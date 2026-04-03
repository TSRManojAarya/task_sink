import React, { useEffect, useState } from 'react';
import { Grid, Card, CardContent, Typography, Button, TextField, Dialog, DialogTitle, DialogContent, DialogActions, Box, IconButton, Chip, Link } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import AssignmentIcon from '@mui/icons-material/Assignment';
import api from '../api';
import { useAuthStore } from '../store/authStore';

interface Analysis {
  id: number;
  url: string;
  title: string;
  description: string;
  strengths: string;
  weaknesses: string;
  username: string;
  created_at: string;
}

interface AnalysisBoardProps {
  projectId: number;
}

const AnalysisBoard = ({ projectId }: AnalysisBoardProps) => {
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [open, setOpen] = useState(false);
  const { user } = useAuthStore();

  // Form
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');

  // Task Creation
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<Analysis | null>(null);
  const [taskTitle, setTaskTitle] = useState('');

  const fetchAnalyses = async () => {
    try {
      const res = await api.get(`/projects/${projectId}/analyses`);
      setAnalyses(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAnalyses();
  }, [projectId]);

  const handleCreate = async () => {
    try {
      await api.post(`/projects/${projectId}/analyses`, {
        url,
        title,
        description,
        strengths,
        weaknesses
      });
      setOpen(false);
      // Reset
      setUrl('');
      setTitle('');
      setDescription('');
      setStrengths('');
      setWeaknesses('');
      fetchAnalyses();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this analysis?')) return;
    try {
      await api.delete(`/analyses/${id}`);
      fetchAnalyses();
    } catch (err) {
      console.error(err);
    }
  };

  const openCreateTask = (analysis: Analysis) => {
    setSelectedAnalysis(analysis);
    setTaskTitle(`Implement features from ${analysis.title}`);
    setTaskDialogOpen(true);
  };

  const handleCreateTask = async () => {
    if (!selectedAnalysis) return;
    try {
      await api.post(`/projects/${projectId}/tasks`, {
        title: taskTitle,
        description: `Based on analysis of ${selectedAnalysis.title} (${selectedAnalysis.url}).\n\nNotes: ${selectedAnalysis.description}\n\nStrengths to emulate: ${selectedAnalysis.strengths}`,
        priority: 'MEDIUM',
        due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // 1 week from now
      });
      setTaskDialogOpen(false);
      alert('Task created successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to create task. Only admins can create tasks.');
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h6">Competitor & Reference Analysis</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>
          Add Analysis
        </Button>
      </Box>

      <Grid container spacing={3}>
        {analyses.map((item) => (
          <Grid item xs={12} md={6} lg={4} key={item.id}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="h6" noWrap title={item.title}>
                    {item.title}
                  </Typography>
                  <IconButton size="small" onClick={() => handleDelete(item.id)} color="error">
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
                
                {item.url && (
                  <Link href={item.url} target="_blank" rel="noopener" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 2, fontSize: '0.875rem' }}>
                    {item.url} <OpenInNewIcon sx={{ fontSize: 14 }} />
                  </Link>
                )}

                <Typography variant="body2" color="textSecondary" paragraph sx={{ whiteSpace: 'pre-wrap' }}>
                  {item.description}
                </Typography>

                <Grid container spacing={1} sx={{ mt: 1 }}>
                  <Grid item xs={6}>
                    <Typography variant="caption" fontWeight="bold" color="success.main">Strengths</Typography>
                    <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>{item.strengths || '-'}</Typography>
                  </Grid>
                  <Grid item xs={6}>
                    <Typography variant="caption" fontWeight="bold" color="error.main">Weaknesses</Typography>
                    <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>{item.weaknesses || '-'}</Typography>
                  </Grid>
                </Grid>
              </CardContent>
              <Box sx={{ p: 2, pt: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #f0f0f0' }}>
                <Typography variant="caption" color="textSecondary">
                  Added by {item.username} on {new Date(item.created_at).toLocaleDateString()}
                </Typography>
                {user?.role === 'admin' && (
                  <Button 
                    size="small" 
                    startIcon={<AssignmentIcon />} 
                    onClick={() => openCreateTask(item)}
                  >
                    Create Task
                  </Button>
                )}
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Add Analysis Dialog */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Analysis</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField
              label="Website Title / Name"
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <TextField
              label="URL"
              fullWidth
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
            />
            <TextField
              label="General Notes / Description"
              fullWidth
              multiline
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <TextField
              label="Strengths (What they do well)"
              fullWidth
              multiline
              rows={2}
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
            />
            <TextField
              label="Weaknesses (What we can improve)"
              fullWidth
              multiline
              rows={2}
              value={weaknesses}
              onChange={(e) => setWeaknesses(e.target.value)}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained" disabled={!title}>Add</Button>
        </DialogActions>
      </Dialog>

      {/* Create Task Dialog */}
      <Dialog open={taskDialogOpen} onClose={() => setTaskDialogOpen(false)}>
        <DialogTitle>Create Task from Analysis</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Task Title"
            fullWidth
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
          />
          <Typography variant="caption" color="textSecondary">
            This will create a new task in the project backlog with details from the analysis.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTaskDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCreateTask} variant="contained">Create Task</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AnalysisBoard;
