import React, { useState } from 'react';
import { Container, Typography, Paper, Grid, Card, CardActionArea, CardContent, Button, Box } from '@mui/material';
import { useAuthStore } from '../store/authStore';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import CodeIcon from '@mui/icons-material/Code';
import BrushIcon from '@mui/icons-material/Brush';
import StorageIcon from '@mui/icons-material/Storage';
import LanguageIcon from '@mui/icons-material/Language';

const roles = [
  { id: 'UI/UX Designer', label: 'UI/UX Designer', icon: <BrushIcon fontSize="large" /> },
  { id: 'Java Developer', label: 'Java Developer', icon: <CodeIcon fontSize="large" /> },
  { id: 'MERN Stack Developer', label: 'MERN Stack Developer', icon: <LanguageIcon fontSize="large" /> },
  { id: 'PERN Stack Developer', label: 'PERN Stack Developer', icon: <StorageIcon fontSize="large" /> },
  { id: 'Python Developer', label: 'Python Developer', icon: <CodeIcon fontSize="large" /> },
  { id: 'Frontend Developer', label: 'Frontend Developer', icon: <LanguageIcon fontSize="large" /> },
  { id: 'Backend Developer', label: 'Backend Developer', icon: <StorageIcon fontSize="large" /> },
];

const Onboarding = () => {
  const { user, checkAuth } = useAuthStore();
  const [selectedRole, setSelectedRole] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async () => {
    if (!selectedRole) return;
    try {
      await api.put('/users/profile', { specialization: selectedRole });
      await checkAuth(); // Refresh user data
      navigate('/');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Container maxWidth="md" sx={{ mt: 8 }}>
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h4" gutterBottom>
          Welcome, {user?.username}!
        </Typography>
        <Typography variant="h6" color="textSecondary" paragraph>
          Please select your specialization to continue. This cannot be changed later.
        </Typography>

        <Grid container spacing={2} sx={{ mt: 4, mb: 4 }}>
          {roles.map((role) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={role.id}>
              <Card 
                sx={{ 
                  border: selectedRole === role.id ? '2px solid #eab308' : '1px solid #e0e0e0',
                  bgcolor: selectedRole === role.id ? '#fefce8' : 'white'
                }}
              >
                <CardActionArea onClick={() => setSelectedRole(role.id)} sx={{ height: '100%', p: 2 }}>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    {role.icon}
                    <Typography variant="h6">{role.label}</Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Button 
          variant="contained" 
          size="large" 
          disabled={!selectedRole}
          onClick={handleSubmit}
          sx={{ minWidth: 200 }}
        >
          Confirm & Continue
        </Button>
      </Paper>
    </Container>
  );
};

export default Onboarding;
