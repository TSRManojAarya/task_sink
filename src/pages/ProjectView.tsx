import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Grid, Paper, Typography, Tabs, Tab, Box, Button, Dialog, DialogTitle, DialogContent, TextField, DialogActions, FormControl, InputLabel, Select, MenuItem, Chip, Stack, Divider } from '@mui/material';
import TaskBoard from '../components/TaskBoard';
import ChatPanel from '../components/ChatPanel';
import AnalysisBoard from '../components/AnalysisBoard';
import api from '../api';
import { useSocket } from '../context/SocketContext';
import { useAuthStore } from '../store/authStore';

interface Project {
  id: number;
  name: string;
  description: string;
  project_idea?: string;
  tech_stack?: string;
  team_size?: number;
}

interface Member {
  id: number;
  username: string;
  email: string;
  role: string;
  specialization?: string;
}

const ProjectView = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tab, setTab] = useState(0);
  const { socket } = useSocket();
  const { user } = useAuthStore();
  const [openMemberDialog, setOpenMemberDialog] = useState(false);
  const [allUsers, setAllUsers] = useState<Member[]>([]);
  const [selectedUser, setSelectedUser] = useState('');

  useEffect(() => {
    if (id && socket) {
      socket.emit('joinProject', id);
      return () => {
        socket.emit('leaveProject', id);
      };
    }
  }, [id, socket]);

  useEffect(() => {
    const fetchProjectData = async () => {
      try {
        const pRes = await api.get(`/projects/${id}`);
        setProject(pRes.data);
        const mRes = await api.get(`/projects/${id}/members`);
        setMembers(Array.isArray(mRes.data) ? mRes.data : []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchProjectData();
  }, [id]);

  const handleAddMember = async () => {
    try {
      await api.post(`/projects/${id}/members`, { userId: selectedUser });
      setOpenMemberDialog(false);
      const mRes = await api.get(`/projects/${id}/members`);
      setMembers(Array.isArray(mRes.data) ? mRes.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const openAddMember = async () => {
    const res = await api.get('/users');
    setAllUsers(Array.isArray(res.data) ? res.data : []);
    setOpenMemberDialog(true);
  };

  if (!project) return <Typography>Loading...</Typography>;

  return (
    <Container maxWidth="xl">
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <Typography variant="h4" gutterBottom>{project.name}</Typography>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              {project.tech_stack && (
                <Chip label={project.tech_stack} size="small" variant="outlined" color="primary" />
              )}
              {project.team_size && (
                <Chip label={`${members.length} / ${project.team_size} Members`} size="small" variant="outlined" />
              )}
            </Stack>
          </div>
          {(user?.role === 'admin' || members.find(m => m.id === user?.id)?.role === 'owner') && (
            <Button variant="outlined" onClick={openAddMember}>
              Manage Members
            </Button>
          )}
        </Box>
        <Typography variant="subtitle1" color="textSecondary" paragraph>
          {project.description}
        </Typography>
      </Box>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 9 }}>
          <Paper sx={{ p: 0, height: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2, pt: 1 }}>
              <Tab label="Task Board" />
              <Tab label="Project Details" />
              <Tab label="Team" />
              <Tab label="Analysis" />
            </Tabs>
            <Box sx={{ flexGrow: 1, overflow: 'auto', p: 3 }}>
              {tab === 0 && (
                <TaskBoard 
                  projectId={Number(id)} 
                  members={members} 
                  currentUserRole={members.find(m => m.id === user?.id)?.role}
                />
              )}
              
              {tab === 1 && (
                <Box>
                  <Typography variant="h6" gutterBottom>Project Vision</Typography>
                  <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: '#f9f9f9' }}>
                    <Typography variant="body1" style={{ whiteSpace: 'pre-wrap' }}>
                      {project.project_idea || 'No detailed vision provided.'}
                    </Typography>
                  </Paper>

                  <Grid container spacing={3}>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <Typography variant="h6" gutterBottom>Tech Stack</Typography>
                      <Typography variant="body1">{project.tech_stack || 'Not specified'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, md: 6 }}>
                      <Typography variant="h6" gutterBottom>Team Size</Typography>
                      <Typography variant="body1">{project.team_size ? `${project.team_size} Members` : 'Not specified'}</Typography>
                    </Grid>
                  </Grid>
                </Box>
              )}

              {tab === 2 && (
                <Grid container spacing={2}>
                  {members.map((member) => (
                    <Grid size={{ xs: 12, sm: 6, md: 4 }} key={member.id}>
                      <Paper variant="outlined" sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box 
                          sx={{ 
                            width: 40, height: 40, borderRadius: '50%', bgcolor: 'primary.main', color: 'white',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold'
                          }}
                        >
                          {member.username[0].toUpperCase()}
                        </Box>
                        <Box>
                          <Typography variant="subtitle1">{member.username}</Typography>
                          <Typography variant="caption" color="textSecondary" display="block">{member.specialization || member.role}</Typography>
                          <Typography variant="caption" color="textSecondary">{member.email}</Typography>
                        </Box>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              )}

              {tab === 3 && <AnalysisBoard projectId={Number(id)} />}
            </Box>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 3 }}>
          <Paper sx={{ p: 2, height: '80vh', display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" gutterBottom>Team Chat</Typography>
            <ChatPanel projectId={Number(id)} />
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={openMemberDialog} onClose={() => setOpenMemberDialog(false)}>
        <DialogTitle>Add Member</DialogTitle>
        <DialogContent sx={{ minWidth: 300 }}>
          <FormControl fullWidth margin="dense">
            <InputLabel>User</InputLabel>
            <Select value={selectedUser} onChange={(e) => setSelectedUser(e.target.value as string)}>
              {allUsers.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.username} ({u.specialization || 'No Role'})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenMemberDialog(false)}>Cancel</Button>
          <Button onClick={handleAddMember} variant="contained">Add</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProjectView;
