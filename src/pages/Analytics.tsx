import React, { useEffect, useState } from 'react';
import { Container, Typography, Grid, Paper, List, ListItem, ListItemText, Divider, Box, Card, CardContent, Avatar, Chip } from '@mui/material';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import api from '../api';
import AssignmentIcon from '@mui/icons-material/Assignment';
import FolderIcon from '@mui/icons-material/Folder';
import TimelineIcon from '@mui/icons-material/Timeline';

interface AnalyticsData {
  totalProjects: number;
  totalTasks: number;
  totalUsers: number;
  tasksByStatus: { status: string; count: number }[];
  recentActivity: {
    id: number;
    username: string;
    action: string;
    details: string;
    created_at: string;
  }[];
}

const COLORS = ['#eab308', '#f59e0b', '#facc15', '#f59e0b', '#ef4444', '#fef08a'];

const Analytics = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get('/analytics');
        if (res.data && typeof res.data === 'object' && !Array.isArray(res.data) && res.data.tasksByStatus) {
          setData(res.data);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  if (!data) return <Typography>Loading...</Typography>;

  const StatCard = ({ title, value, icon, color }: { title: string, value: number, icon: React.ReactNode, color: string }) => (
    <Card sx={{ height: '100%', display: 'flex', alignItems: 'center', p: 2 }}>
      <Avatar sx={{ bgcolor: `${color}20`, color: color, width: 56, height: 56, mr: 2 }}>
        {icon}
      </Avatar>
      <Box>
        <Typography variant="h4" sx={{ color: '#1e293b' }}>{value}</Typography>
        <Typography variant="subtitle2" color="textSecondary">{title}</Typography>
      </Box>
    </Card>
  );

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 8 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" gutterBottom>Analytics Overview</Typography>
        <Typography variant="subtitle1">Track project performance and team activity</Typography>
      </Box>
      
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 4 }}>
          <StatCard title="Total Projects" value={data.totalProjects} icon={<FolderIcon fontSize="large" />} color="#eab308" />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <StatCard title="Total Tasks" value={data.totalTasks} icon={<AssignmentIcon fontSize="large" />} color="#f59e0b" />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <StatCard title="Active Users" value={data.totalUsers} icon={<TimelineIcon fontSize="large" />} color="#facc15" />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper sx={{ p: 3, height: 400 }}>
            <Typography variant="h6" gutterBottom>Task Distribution by Status</Typography>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.tasksByStatus} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                />
                <Bar dataKey="count" fill="#eab308" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
           <Paper sx={{ p: 3, height: 400 }}>
            <Typography variant="h6" gutterBottom>Status Breakdown</Typography>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.tasksByStatus}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="count"
                >
                  {data.tasksByStatus.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>Recent Activity Log</Typography>
            <List sx={{ maxHeight: 400, overflow: 'auto' }}>
              {data.recentActivity.map((log, index) => (
                <React.Fragment key={log.id}>
                  <ListItem alignItems="flex-start" sx={{ px: 0 }}>
                    <Avatar sx={{ bgcolor: '#fefce8', color: '#eab308', mr: 2, width: 32, height: 32, fontSize: 14 }}>
                      {log.username[0].toUpperCase()}
                    </Avatar>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{log.username}</Typography>
                          <Typography variant="body2" color="textSecondary">{log.action}</Typography>
                          <Typography variant="caption" sx={{ ml: 'auto', color: '#94a3b8' }}>
                            {new Date(log.created_at).toLocaleString()}
                          </Typography>
                        </Box>
                      }
                      secondary={
                        <Typography variant="body2" sx={{ mt: 0.5, color: '#475569' }}>
                          {log.details}
                        </Typography>
                      }
                    />
                  </ListItem>
                  {index < data.recentActivity.length - 1 && <Divider component="li" sx={{ my: 1 }} />}
                </React.Fragment>
              ))}
            </List>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Analytics;
