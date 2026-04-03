import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import db, { initDb } from './src/db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-prod';

// Initialize DB
initDb();

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*", // Allow all in dev
      methods: ["GET", "POST"]
    }
  });

  app.use(express.json());
  app.use(cors());

  // --- Middleware ---
  const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // --- Socket.io ---
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication error'));
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) return next(new Error('Authentication error'));
      socket.data.user = decoded;
      next();
    });
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.data.user.username);

    socket.on('joinProject', (projectId) => {
      socket.join(`project-${projectId}`);
      console.log(`User ${socket.data.user.username} joined project-${projectId}`);
    });

    socket.on('leaveProject', (projectId) => {
      socket.leave(`project-${projectId}`);
    });

    socket.on('sendMessage', (data) => {
      // data: { projectId, content }
      const { projectId, content } = data;
      const stmt = db.prepare('INSERT INTO messages (project_id, user_id, content) VALUES (?, ?, ?)');
      const info = stmt.run(projectId, socket.data.user.id, content);
      
      const message = {
        id: info.lastInsertRowid,
        project_id: projectId,
        user_id: socket.data.user.id,
        username: socket.data.user.username, // Send username for display
        content,
        created_at: new Date().toISOString()
      };

      io.to(`project-${projectId}`).emit('newMessage', message);
    });

    socket.on('disconnect', () => {
      console.log('User disconnected');
    });
  });

  // --- API Routes ---

  // Auth
  app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, role } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const stmt = db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)');
      const info = stmt.run(username, email, hashedPassword, role || 'member');
      const token = jwt.sign({ id: info.lastInsertRowid, username, role: role || 'member' }, JWT_SECRET);
      res.json({ token, user: { id: info.lastInsertRowid, username, email, role: role || 'member' } });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    const user = stmt.get(email) as any;

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET);
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role, specialization: user.specialization } });
  });

  app.get('/api/auth/me', authenticateToken, (req: any, res) => {
    const stmt = db.prepare('SELECT id, username, email, role, specialization FROM users WHERE id = ?');
    const user = stmt.get(req.user.id);
    if (!user) return res.sendStatus(404);
    res.json(user);
  });

  // Projects
  app.get('/api/projects', authenticateToken, (req: any, res) => {
    // If admin, see all? Or just ones they are in? Let's say admins see all, members see joined.
    let stmt;
    if (req.user.role === 'admin') {
      stmt = db.prepare(`
        SELECT p.*, u.username as owner_name,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as total_tasks,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'APPROVED') as completed_tasks,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'SUBMITTED') as submitted_tasks
        FROM projects p 
        JOIN users u ON p.created_by = u.id
      `);
      res.json(stmt.all());
    } else {
      stmt = db.prepare(`
        SELECT p.*, u.username as owner_name,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as total_tasks,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND status = 'APPROVED') as completed_tasks
        FROM projects p 
        JOIN users u ON p.created_by = u.id
        JOIN project_members pm ON p.id = pm.project_id
        WHERE pm.user_id = ?
      `);
      res.json(stmt.all(req.user.id));
    }
  });

  app.post('/api/projects', authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Only admins can create projects' });
    const { name, description, project_idea, tech_stack, team_size, members } = req.body;
    
    const insertProject = db.prepare('INSERT INTO projects (name, description, project_idea, tech_stack, team_size, created_by) VALUES (?, ?, ?, ?, ?, ?)');
    const info = insertProject.run(name, description, project_idea, tech_stack, team_size, req.user.id);
    const projectId = info.lastInsertRowid;
    
    // Add creator as owner
    const insertMember = db.prepare('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)');
    insertMember.run(projectId, req.user.id, 'owner');

    // Add assigned members
    if (members && Array.isArray(members)) {
      const insertAssignedMember = db.prepare('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)');
      for (const userId of members) {
        if (userId !== req.user.id) { // Avoid duplicate insert for owner
          insertAssignedMember.run(projectId, userId, 'member');
        }
      }
    }

    const newProject = { 
      id: projectId, 
      name, 
      description, 
      project_idea, 
      tech_stack, 
      team_size, 
      created_by: req.user.id, 
      owner_name: req.user.username,
      total_tasks: 0,
      completed_tasks: 0,
      submitted_tasks: 0
    };
    io.emit('projectCreated', newProject);

    res.json(newProject);
  });

  app.get('/api/projects/:id', authenticateToken, (req: any, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    // Check membership
    const member = db.prepare('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?').get(req.params.id, req.user.id);
    if (!member && req.user.role !== 'admin') return res.status(403).json({ error: 'Access denied' });

    res.json(project);
  });

  // Project Members
  app.get('/api/projects/:id/members', authenticateToken, (req: any, res) => {
     const members = db.prepare(`
       SELECT u.id, u.username, u.email, pm.role 
       FROM project_members pm
       JOIN users u ON pm.user_id = u.id
       WHERE pm.project_id = ?
     `).all(req.params.id);
     res.json(members);
  });

  app.post('/api/projects/:id/members', authenticateToken, (req: any, res) => {
    // Check if user is admin OR project owner
    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(req.params.id, req.user.id) as any;
    const isOwner = member?.role === 'owner' || req.user.role === 'admin';
    
    if (!isOwner) return res.status(403).json({ error: 'Only admins or project owners can add members' });
    
    const { userId } = req.body;
    try {
      const stmt = db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)');
      stmt.run(req.params.id, userId);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: 'User already in project or invalid' });
    }
  });

  // Tasks
  app.get('/api/my-tasks', authenticateToken, (req: any, res) => {
    const tasks = db.prepare(`
      SELECT t.*, p.name as project_name, u.username as assigned_to_name 
      FROM tasks t
      JOIN projects p ON t.project_id = p.id
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.assigned_to = ? AND t.status != 'APPROVED'
      ORDER BY t.due_date ASC
    `).all(req.user.id);
    res.json(tasks);
  });

  app.get('/api/projects/:id/tasks', authenticateToken, (req: any, res) => {
    const tasks = db.prepare(`
      SELECT t.*, u.username as assigned_to_name 
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.project_id = ?
    `).all(req.params.id);
    res.json(tasks);
  });

  app.post('/api/projects/:id/tasks', authenticateToken, (req: any, res) => {
    // Check if user is admin OR project owner
    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(req.params.id, req.user.id) as any;
    const isOwner = member?.role === 'owner' || req.user.role === 'admin';

    if (!isOwner) return res.status(403).json({ error: 'Only admins or project owners can create tasks' });
    const { title, description, assigned_to, priority, due_date } = req.body;
    
    const stmt = db.prepare(`
      INSERT INTO tasks (project_id, title, description, assigned_to, priority, due_date, status)
      VALUES (?, ?, ?, ?, ?, ?, 'TODO')
    `);
    const info = stmt.run(req.params.id, title, description, assigned_to, priority, due_date);
    
    const newTask = {
      id: info.lastInsertRowid,
      project_id: req.params.id,
      title,
      description,
      assigned_to,
      priority,
      due_date,
      status: 'TODO'
    };

    io.to(`project-${req.params.id}`).emit('taskCreated', newTask);
    
    // Log activity
    db.prepare('INSERT INTO activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(req.params.id, req.user.id, 'TASK_CREATED', `Created task: ${title}`);

    // Create Notification
    if (assigned_to) {
      db.prepare('INSERT INTO notifications (user_id, type, content, reference_id) VALUES (?, ?, ?, ?)').run(assigned_to, 'TASK_ASSIGNED', `You have been assigned a new task: ${title}`, newTask.id);
    }

    res.json(newTask);
  });

  app.put('/api/tasks/:id', authenticateToken, (req: any, res) => {
    const { status, assigned_to } = req.body;
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id) as any;
    
    if (!task) return res.status(404).json({ error: 'Task not found' });

    // Check project membership and role
    const member = db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id) as any;
    if (!member && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not a member of this project' });
    }

    const isOwner = member?.role === 'owner' || req.user.role === 'admin';
    const isAssigned = task.assigned_to === req.user.id;

    // Permission check for status update
    if (status) {
      // 1. Starting a task: Any member can start if unassigned, or assigned user can start
      if (status === 'IN_PROGRESS') {
        if (!task.assigned_to) {
          // Auto-assign to the user who starts it
          db.prepare('UPDATE tasks SET status = ?, assigned_to = ? WHERE id = ?').run(status, req.user.id, req.params.id);
        } else if (isAssigned || isOwner) {
          db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, req.params.id);
        } else {
          return res.status(403).json({ error: 'Not authorized to start this task' });
        }
      } 
      // 2. Approving/Correcting: Owners or admins only
      else if (['APPROVED', 'CORRECTION'].includes(status)) {
        if (!isOwner) {
          return res.status(403).json({ error: 'Only project owners or admins can approve/correct tasks' });
        }
        db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, req.params.id);
      }
      // 3. Submitting/Resubmitting: Assigned user only
      else if (['SUBMITTED', 'RESUBMITTED'].includes(status)) {
        if (!isAssigned && !isOwner) {
          return res.status(403).json({ error: 'Not authorized to submit this task' });
        }
        db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, req.params.id);
      }
      else {
        // Fallback for other statuses
        if (!isOwner && !isAssigned) {
          return res.status(403).json({ error: 'Not authorized to update this task' });
        }
        db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, req.params.id);
      }

      io.to(`project-${task.project_id}`).emit('taskUpdated', { id: task.id, status });
      
      // Log activity
      db.prepare('INSERT INTO activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(task.project_id, req.user.id, 'TASK_STATUS_UPDATE', `Updated task ${task.title} to ${status}`);
    } else if (assigned_to && isOwner) {
      // Allow owners/admins to reassign
      db.prepare('UPDATE tasks SET assigned_to = ? WHERE id = ?').run(assigned_to, req.params.id);
      io.to(`project-${task.project_id}`).emit('taskUpdated', { id: task.id, assigned_to });
    }

    res.json({ success: true });
  });

  // Messages
  app.get('/api/projects/:id/messages', authenticateToken, (req: any, res) => {
    const messages = db.prepare(`
      SELECT m.*, u.username 
      FROM messages m
      JOIN users u ON m.user_id = u.id
      WHERE m.project_id = ?
      ORDER BY m.created_at ASC
    `).all(req.params.id);
    res.json(messages);
  });

  // Profile
  app.put('/api/users/profile', authenticateToken, (req: any, res) => {
    const { specialization } = req.body;
    if (!specialization) return res.status(400).json({ error: 'Specialization is required' });
    
    // Check if already set (optional, based on requirement "if they one time select the roll it cannot to be changes")
    const user = db.prepare('SELECT specialization FROM users WHERE id = ?').get(req.user.id) as any;
    if (user.specialization && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Specialization already set and cannot be changed' });
    }

    db.prepare('UPDATE users SET specialization = ? WHERE id = ?').run(specialization, req.user.id);
    res.json({ success: true, specialization });
  });

  // Users (for assignment and management)
  app.get('/api/users', authenticateToken, (req: any, res) => {
    const users = db.prepare('SELECT id, username, email, role, specialization, created_at FROM users').all();
    res.json(users);
  });

  app.post('/api/users', authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Only admins can create users' });
    const { username, email, password, role, specialization } = req.body;
    
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const stmt = db.prepare('INSERT INTO users (username, email, password_hash, role, specialization) VALUES (?, ?, ?, ?, ?)');
      const info = stmt.run(username, email, hashedPassword, role || 'member', specialization);
      
      res.json({ 
        id: info.lastInsertRowid, 
        username, 
        email, 
        role: role || 'member', 
        specialization,
        created_at: new Date().toISOString()
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Notifications
  app.get('/api/notifications', authenticateToken, (req: any, res) => {
    const notifications = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20').all(req.user.id);
    res.json(notifications);
  });

  app.post('/api/notifications/mark-read', authenticateToken, (req: any, res) => {
    const { id } = req.body;
    if (id) {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
    } else {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    }
    res.json({ success: true });
  });

  // Notes
  app.get('/api/notes', authenticateToken, (req: any, res) => {
    const notes = db.prepare('SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
    res.json(notes);
  });

  app.post('/api/notes', authenticateToken, (req: any, res) => {
    const { title, content, color } = req.body;
    const stmt = db.prepare('INSERT INTO notes (user_id, title, content, color) VALUES (?, ?, ?, ?)');
    const info = stmt.run(req.user.id, title, content, color || '#ffffff');
    res.json({ id: info.lastInsertRowid, user_id: req.user.id, title, content, color, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  });

  app.put('/api/notes/:id', authenticateToken, (req: any, res) => {
    const { title, content, color } = req.body;
    const stmt = db.prepare('UPDATE notes SET title = ?, content = ?, color = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?');
    stmt.run(title, content, color, req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.delete('/api/notes/:id', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  // Project Analysis
  app.get('/api/projects/:id/analyses', authenticateToken, (req: any, res) => {
    const analyses = db.prepare(`
      SELECT pa.*, u.username 
      FROM project_analyses pa
      JOIN users u ON pa.user_id = u.id
      WHERE pa.project_id = ?
      ORDER BY pa.created_at DESC
    `).all(req.params.id);
    res.json(analyses);
  });

  app.post('/api/projects/:id/analyses', authenticateToken, (req: any, res) => {
    const { url, title, description, strengths, weaknesses } = req.body;
    const stmt = db.prepare('INSERT INTO project_analyses (project_id, user_id, url, title, description, strengths, weaknesses) VALUES (?, ?, ?, ?, ?, ?, ?)');
    const info = stmt.run(req.params.id, req.user.id, url, title, description, strengths, weaknesses);
    
    const newAnalysis = {
      id: info.lastInsertRowid,
      project_id: req.params.id,
      user_id: req.user.id,
      url,
      title,
      description,
      strengths,
      weaknesses,
      created_at: new Date().toISOString(),
      username: req.user.username
    };

    // Log activity
    db.prepare('INSERT INTO activity_logs (project_id, user_id, action, details) VALUES (?, ?, ?, ?)').run(req.params.id, req.user.id, 'ANALYSIS_ADDED', `Added analysis for: ${title}`);

    res.json(newAnalysis);
  });

  app.delete('/api/analyses/:id', authenticateToken, (req: any, res) => {
    const analysis = db.prepare('SELECT * FROM project_analyses WHERE id = ?').get(req.params.id) as any;
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    // Permission check: Admin or creator
    if (req.user.role !== 'admin' && analysis.user_id !== req.user.id) {
       return res.status(403).json({ error: 'Not authorized to delete this analysis' });
    }

    db.prepare('DELETE FROM project_analyses WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // Analytics
  app.get('/api/analytics', authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Access denied' });

    const totalProjects = db.prepare('SELECT COUNT(*) as count FROM projects').get() as any;
    const totalTasks = db.prepare('SELECT COUNT(*) as count FROM tasks').get() as any;
    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as any;
    const tasksByStatus = db.prepare('SELECT status, COUNT(*) as count FROM tasks GROUP BY status').all();
    const recentActivity = db.prepare(`
      SELECT al.*, u.username 
      FROM activity_logs al
      JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC
      LIMIT 20
    `).all();

    res.json({
      totalProjects: totalProjects.count,
      totalTasks: totalTasks.count,
      totalUsers: totalUsers.count,
      tasksByStatus,
      recentActivity
    });
  });

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production (if built)
    app.use(express.static(path.join(__dirname, 'dist')));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
