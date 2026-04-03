import React, { useEffect, useState } from 'react';
import { Grid, Card, CardContent, Typography, Chip, Button, Dialog, DialogTitle, DialogContent, TextField, DialogActions, FormControl, InputLabel, Select, MenuItem, Box } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useSocket } from '../context/SocketContext';
import { useAuthStore } from '../store/authStore';
import api from '../api';

interface Task {
  id: number;
  project_id: number;
  title: string;
  description: string;
  status: 'TODO' | 'IN_PROGRESS' | 'SUBMITTED' | 'CORRECTION' | 'RESUBMITTED' | 'APPROVED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  assigned_to: number;
  assigned_to_name: string;
  due_date: string;
}

interface Member {
  id: number;
  username: string;
}

const TaskBoard = ({ projectId, members, currentUserRole }: { projectId: number, members: Member[], currentUserRole?: string }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const { socket } = useSocket();
  const { user } = useAuthStore();
  const [open, setOpen] = useState(false);
  
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');

  const fetchTasks = async () => {
    const res = await api.get(`/projects/${projectId}/tasks`);
    setTasks(Array.isArray(res.data) ? res.data : []);
  };

  useEffect(() => {
    fetchTasks();
  }, [projectId]);

  useEffect(() => {
    if (!socket) return;

    socket.on('taskCreated', (newTask: Task) => {
      if (Number(newTask.project_id) === projectId) {
         setTasks((prev) => [...prev, newTask]);
      }
    });

    socket.on('taskUpdated', (updatedTask: { id: number, status: string }) => {
      setTasks((prev) => prev.map(t => t.id === updatedTask.id ? { ...t, status: updatedTask.status as any } : t));
    });

    return () => {
      socket.off('taskCreated');
      socket.off('taskUpdated');
    };
  }, [socket, projectId]);

  const handleCreate = async () => {
    try {
      await api.post(`/projects/${projectId}/tasks`, {
        title,
        description,
        assigned_to: assignedTo,
        priority,
        due_date: dueDate
      });
      setOpen(false);
      // Reset form
      setTitle('');
      setDescription('');
      setAssignedTo('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleStatusChange = async (taskId: number, newStatus: string) => {
    try {
      await api.put(`/tasks/${taskId}`, { status: newStatus });
    } catch (err) {
      console.error(err);
    }
  };

  const columns = ['TODO', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED'];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'TODO': return 'default';
      case 'IN_PROGRESS': return 'primary';
      case 'SUBMITTED': return 'warning';
      case 'APPROVED': return 'success';
      default: return 'default';
    }
  };

  return (
    <Box>
      {(user?.role === 'admin' || currentUserRole === 'owner') && (
        <Button startIcon={<AddIcon />} variant="contained" onClick={() => setOpen(true)} sx={{ mb: 2 }}>
          New Task
        </Button>
      )}
      
      <Grid container spacing={2}>
        {columns.map((status) => (
          <Grid size={{ xs: 12, md: 3 }} key={status}>
            <Typography variant="h6" align="center" gutterBottom>{status}</Typography>
            <Box sx={{ bgcolor: '#f5f5f5', p: 1, minHeight: 400, borderRadius: 1 }}>
              {tasks.filter(t => t.status === status || (status === 'SUBMITTED' && ['CORRECTION', 'RESUBMITTED'].includes(t.status))).map((task) => (
                <Card key={task.id} sx={{ mb: 1 }}>
                  <CardContent>
                    <Typography variant="subtitle1">{task.title}</Typography>
                    <Typography variant="body2" color="textSecondary" gutterBottom>{task.description}</Typography>
                    <Box display="flex" justifyContent="space-between" alignItems="center" mt={1}>
                      <Chip label={task.priority} size="small" color={task.priority === 'URGENT' ? 'error' : 'default'} />
                      <Typography variant="caption">{task.assigned_to_name || 'Unassigned'}</Typography>
                    </Box>
                    
                    <Box mt={2} display="flex" gap={1} flexWrap="wrap">
                      {/* Workflow Actions */}
                      {status === 'TODO' && (
                        <Button size="small" onClick={() => handleStatusChange(task.id, 'IN_PROGRESS')}>Start</Button>
                      )}
                      {status === 'IN_PROGRESS' && (task.assigned_to === user?.id || currentUserRole === 'owner' || user?.role === 'admin') && (
                        <Button size="small" onClick={() => handleStatusChange(task.id, 'SUBMITTED')}>Submit</Button>
                      )}
                      {['SUBMITTED', 'CORRECTION', 'RESUBMITTED'].includes(task.status) && (user?.role === 'admin' || currentUserRole === 'owner') && (
                        <>
                          <Button size="small" color="success" onClick={() => handleStatusChange(task.id, 'APPROVED')}>Approve</Button>
                          <Button size="small" color="error" onClick={() => handleStatusChange(task.id, 'CORRECTION')}>Request Correction</Button>
                        </>
                      )}
                       {task.status === 'CORRECTION' && (task.assigned_to === user?.id || currentUserRole === 'owner' || user?.role === 'admin') && (
                        <Button size="small" onClick={() => handleStatusChange(task.id, 'RESUBMITTED')}>Resubmit</Button>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          </Grid>
        ))}
      </Grid>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Create Task</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            multiline
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <FormControl fullWidth margin="dense">
            <InputLabel>Assign To</InputLabel>
            <Select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
              {members.map((m) => (
                <MenuItem key={m.id} value={m.id}>{m.username}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth margin="dense">
            <InputLabel>Priority</InputLabel>
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <MenuItem value="LOW">Low</MenuItem>
              <MenuItem value="MEDIUM">Medium</MenuItem>
              <MenuItem value="HIGH">High</MenuItem>
              <MenuItem value="URGENT">Urgent</MenuItem>
            </Select>
          </FormControl>
          <TextField
            margin="dense"
            label="Due Date"
            type="date"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained">Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TaskBoard;
