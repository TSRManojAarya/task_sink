import React, { useEffect, useState } from 'react';
import { Container, Typography, Grid, Card, CardContent, CardActions, Button, Dialog, DialogTitle, DialogContent, TextField, DialogActions, Fab, Box, LinearProgress, Chip, Autocomplete, MenuItem, Avatar } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuthStore, User } from '../store/authStore';
import { useSocket } from '../context/SocketContext';

interface Project {
  id: number;
  name: string;
  description: string;
  project_idea?: string;
  tech_stack?: string;
  team_size?: number;
  owner_name: string;
  created_at: string;
  total_tasks?: number;
  completed_tasks?: number;
  submitted_tasks?: number;
}

const Dashboard = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [open, setOpen] = useState(false);
  
  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [projectIdea, setProjectIdea] = useState('');
  const [techStack, setTechStack] = useState('');
  const [teamSize, setTeamSize] = useState<number | ''>('');
  const [selectedMembers, setSelectedMembers] = useState<User[]>([]);

  const { user } = useAuthStore();
  const { socket } = useSocket();
  const navigate = useNavigate();

  // My Tasks State
  const [myTasks, setMyTasks] = useState<any[]>([]);

  const fetchProjects = async () => {
    try {
      const res = await api.get('/projects');
      setProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMyTasks = async () => {
    try {
      const res = await api.get('/my-tasks');
      setMyTasks(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(Array.isArray(res.data) ? res.data.filter((u: User) => u.id !== user?.id) : []); // Exclude self
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchMyTasks();
    if (user?.role === 'admin') {
      fetchUsers();
    }
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    socket.on('projectCreated', (newProject: Project) => {
      setProjects((prev) => [...prev, newProject]);
    });
    socket.on('taskCreated', () => {
      fetchMyTasks();
      fetchProjects(); // Update project progress
    });
    return () => {
      socket.off('projectCreated');
      socket.off('taskCreated');
    };
  }, [socket]);

  const handleCreate = async () => {
    try {
      await api.post('/projects', { 
        name, 
        description,
        project_idea: projectIdea,
        tech_stack: techStack,
        team_size: Number(teamSize),
        members: selectedMembers.map(u => u.id)
      });
      setOpen(false);
      // Reset form
      setName('');
      setDescription('');
      setProjectIdea('');
      setTechStack('');
      setTeamSize('');
      setSelectedMembers([]);
      
      fetchProjects();
    } catch (err) {
      console.error(err);
    }
  };

  const getProjectStatus = (project: Project) => {
    if (!project.total_tasks) return { label: 'Planning', color: 'default' };
    if (project.completed_tasks === project.total_tasks) return { label: 'Completed', color: 'success' };
    if (project.submitted_tasks && project.submitted_tasks > 0) return { label: 'Waiting for Review', color: 'warning' };
    return { label: 'In Progress', color: 'primary' };
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 4 }}>
      {user?.role === 'member' && myTasks.length > 0 && (
        <Box sx={{ mb: 6 }}>
          <Typography variant="h5" gutterBottom sx={{ fontWeight: 800, mb: 3, color: '#1e293b' }}>
            My Active Tasks
          </Typography>
          <Grid container spacing={3}>
            {myTasks.map((task) => (
              <Grid size={{ xs: 12, md: 4 }} key={task.id}>
                <Card sx={{ 
                  p: 2, 
                  borderLeft: `4px solid ${task.priority === 'URGENT' ? '#ef4444' : (task.priority === 'HIGH' ? '#f59e0b' : '#eab308')}`,
                  transition: 'transform 0.2s',
                  '&:hover': { transform: 'translateY(-2px)' }
                }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="subtitle2" color="textSecondary">{task.project_name}</Typography>
                    <Chip label={task.priority} size="small" color={task.priority === 'URGENT' ? 'error' : 'default'} sx={{ height: 20, fontSize: '0.7rem' }} />
                  </Box>
                  <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 600, mb: 1 }}>{task.title}</Typography>
                  <Typography variant="body2" color="textSecondary" noWrap sx={{ mb: 2 }}>{task.description}</Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ color: '#64748b' }}>Due: {new Date(task.due_date).toLocaleDateString()}</Typography>
                    <Button size="small" variant="outlined" onClick={() => navigate(`/projects/${task.project_id}`)}>View</Button>
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      <Typography variant="h4" gutterBottom sx={{ fontWeight: 'bold', mb: 4 }}>
        Project Dashboard
      </Typography>
      
      <Grid container spacing={3}>
        {projects.map((project) => {
          const progress = project.total_tasks ? (project.completed_tasks! / project.total_tasks) * 100 : 0;
          const status = getProjectStatus(project);
          
          return (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={project.id}>
              <Card sx={{ 
                height: '100%', 
                display: 'flex', 
                flexDirection: 'column', 
                position: 'relative',
                overflow: 'visible',
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'translateY(-8px)',
                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                }
              }}>
                <Box sx={{ 
                  position: 'absolute', 
                  top: 0, 
                  left: 0, 
                  right: 0, 
                  height: 6, 
                  background: status.color === 'default' ? '#e2e8f0' : (status.color === 'success' ? '#eab308' : '#eab308'),
                  borderTopLeftRadius: 20,
                  borderTopRightRadius: 20
                }} />
                
                <CardContent sx={{ flexGrow: 1, pt: 4, px: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '1.25rem', color: '#1e293b' }}>{project.name}</Typography>
                    <Chip 
                      label={status.label} 
                      size="small" 
                      sx={{ 
                        fontWeight: 700, 
                        height: 24,
                        bgcolor: status.color === 'default' ? '#f1f5f9' : (status.color === 'success' ? '#fef9c3' : '#fefce8'),
                        color: status.color === 'default' ? '#64748b' : (status.color === 'success' ? '#eab308' : '#ca8a04'),
                      }} 
                    />
                  </Box>
                  
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 3, minHeight: 40, lineHeight: 1.6 }}>
                    {project.description}
                  </Typography>

                  {project.tech_stack && (
                    <Box sx={{ mb: 3, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {project.tech_stack.split(',').slice(0, 3).map((tech, i) => (
                        <Chip 
                          key={i} 
                          label={tech.trim()} 
                          size="small" 
                          sx={{ 
                            borderRadius: 2, 
                            bgcolor: '#f8fafc', 
                            color: '#475569',
                            border: '1px solid #e2e8f0',
                            fontSize: '0.75rem',
                            fontWeight: 600
                          }} 
                        />
                      ))}
                      {project.tech_stack.split(',').length > 3 && (
                        <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center', fontWeight: 600 }}>
                          +{project.tech_stack.split(',').length - 3}
                        </Typography>
                      )}
                    </Box>
                  )}

                  <Box sx={{ mt: 'auto' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1, alignItems: 'center' }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Progress</Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#eab308' }}>{Math.round(progress)}%</Typography>
                    </Box>
                    <LinearProgress 
                      variant="determinate" 
                      value={progress} 
                      sx={{ 
                        height: 8, 
                        borderRadius: 4, 
                        bgcolor: '#f1f5f9',
                        '& .MuiLinearProgress-bar': { 
                          borderRadius: 4,
                          background: 'linear-gradient(90deg, #eab308 0%, #facc15 100%)' 
                        }
                      }} 
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3, pt: 2, borderTop: '1px solid #f1f5f9' }}>
                       <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                         <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: '#fefce8', color: '#eab308', fontWeight: 'bold' }}>
                           {project.owner_name[0]}
                         </Avatar>
                         <Box>
                           <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', display: 'block', lineHeight: 1 }}>
                             {project.owner_name}
                           </Typography>
                           <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.7rem' }}>
                             Owner
                           </Typography>
                         </Box>
                       </Box>
                       <Box sx={{ textAlign: 'right' }}>
                         <Typography variant="caption" sx={{ fontWeight: 700, color: '#334155', display: 'block', lineHeight: 1 }}>
                           {project.completed_tasks || 0}/{project.total_tasks || 0}
                         </Typography>
                         <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.7rem' }}>
                           Tasks
                         </Typography>
                       </Box>
                    </Box>
                  </Box>
                </CardContent>
                <CardActions sx={{ p: 3, pt: 0 }}>
                  <Button 
                    fullWidth 
                    variant="contained" 
                    disableElevation
                    onClick={() => navigate(`/projects/${project.id}`)}
                    sx={{ 
                      borderRadius: 3, 
                      bgcolor: '#f8fafc',
                      color: '#eab308',
                      border: '1px solid #e2e8f0',
                      '&:hover': { 
                        bgcolor: '#eab308', 
                        color: '#0f172a',
                        borderColor: '#eab308',
                        transform: 'translateY(-2px)'
                      }
                    }}
                  >
                    Open Workspace
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {user?.role === 'admin' && (
        <>
          <Fab color="primary" aria-label="add" sx={{ position: 'fixed', bottom: 32, right: 32 }} onClick={() => setOpen(true)}>
            <AddIcon />
          </Fab>
          <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogContent>
              <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    autoFocus
                    label="Project Name"
                    fullWidth
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    label="Description"
                    fullWidth
                    multiline
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <TextField
                    label="Project Idea / Vision"
                    fullWidth
                    multiline
                    rows={3}
                    value={projectIdea}
                    onChange={(e) => setProjectIdea(e.target.value)}
                    placeholder="Describe the core idea and goals of the project..."
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 8 }}>
                  <TextField
                    label="Tech Stack"
                    fullWidth
                    value={techStack}
                    onChange={(e) => setTechStack(e.target.value)}
                    placeholder="e.g. React, Node.js, PostgreSQL"
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField
                    label="Team Size"
                    type="number"
                    fullWidth
                    value={teamSize}
                    onChange={(e) => setTeamSize(Number(e.target.value))}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Autocomplete
                    multiple
                    options={users}
                    getOptionLabel={(option) => `${option.username} (${option.specialization || 'No Role'})`}
                    value={selectedMembers}
                    onChange={(event, newValue) => setSelectedMembers(newValue)}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Assign Members"
                        placeholder="Select developers..."
                      />
                    )}
                    renderTags={(value, getTagProps) =>
                      value.map((option, index) => {
                        const { key, ...tagProps } = getTagProps({ index });
                        return (
                          <Chip
                            key={key}
                            label={option.username}
                            {...tagProps}
                            size="small"
                          />
                        );
                      })
                    }
                  />
                </Grid>
              </Grid>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} variant="contained" disabled={!name}>Create Project</Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </Container>
  );
};

export default Dashboard;
