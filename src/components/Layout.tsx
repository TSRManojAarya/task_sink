import React, { useEffect, useState } from 'react';
import { Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, AppBar, Toolbar, Typography, IconButton, Avatar, Divider, useTheme, useMediaQuery, Badge, Popover } from '@mui/material';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import AssessmentIcon from '@mui/icons-material/Assessment';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsIcon from '@mui/icons-material/Notifications';
import NoteIcon from '@mui/icons-material/Note';
import { useAuthStore } from '../store/authStore';
import api from '../api';

const drawerWidth = 260;

interface Notification {
  id: number;
  type: string;
  content: string;
  is_read: number;
  created_at: string;
}

const Layout = ({ children }: { children: React.ReactNode }) => {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [mobileOpen, setMobileOpen] = React.useState(false);
  
  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Poll for notifications every minute
      const interval = setInterval(fetchNotifications, 60000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleNotificationClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleNotificationClose = () => {
    setAnchorEl(null);
    // Mark all as read on close (optional, or per item)
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id);
    if (unreadIds.length > 0) {
      api.post('/notifications/mark-read', {}); // Mark all for user
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    }
  };

  const open = Boolean(anchorEl);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const menuItems = [
    { text: 'Dashboard', icon: <DashboardIcon />, path: '/' },
    { text: 'Notes', icon: <NoteIcon />, path: '/notes' },
    ...(user?.role === 'admin' ? [
      { text: 'User Management', icon: <PeopleIcon />, path: '/users' },
      { text: 'Analytics', icon: <AssessmentIcon />, path: '/analytics' }
    ] : [])
  ];

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#ffffff', borderRight: '1px solid #e2e8f0' }}>
      <Toolbar sx={{ display: 'flex', alignItems: 'center', px: 3, py: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 800, background: 'linear-gradient(135deg, #eab308 0%, #facc15 100%)', backgroundClip: 'text', WebkitBackgroundClip: 'text', color: 'transparent', letterSpacing: '-0.02em' }}>
          TaskSync
        </Typography>
      </Toolbar>
      
      <Box sx={{ px: 3, mb: 3 }}>
        <Box sx={{ 
          p: 2, 
          borderRadius: 3, 
          bgcolor: '#f8fafc', 
          border: '1px solid #e2e8f0',
          display: 'flex', 
          alignItems: 'center', 
          gap: 2,
        }}>
          <Avatar sx={{ bgcolor: '#eab308', color: '#0f172a', fontWeight: 'bold', width: 40, height: 40 }}>
            {user?.username[0].toUpperCase()}
          </Avatar>
          <Box sx={{ overflow: 'hidden' }}>
            <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, color: '#1e293b' }}>{user?.username}</Typography>
            <Typography variant="caption" noWrap sx={{ color: '#64748b', display: 'block', fontWeight: 500 }}>{user?.role}</Typography>
          </Box>
        </Box>
      </Box>

      <List sx={{ px: 2, flexGrow: 1 }}>
        {menuItems.map((item) => {
          const isSelected = location.pathname === item.path;
          return (
            <ListItem key={item.text} disablePadding sx={{ mb: 1 }}>
              <ListItemButton 
                selected={isSelected}
                onClick={() => navigate(item.path)}
                // Styles handled by theme overrides
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText 
                  primary={item.text} 
                  primaryTypographyProps={{ 
                    fontWeight: isSelected ? 700 : 500,
                    fontSize: '0.95rem',
                  }} 
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Box sx={{ p: 2 }}>
        <ListItemButton 
          onClick={logout}
          sx={{ 
            borderRadius: 3, 
            color: '#ef4444',
            '&:hover': { bgcolor: '#fef2f2' }
          }}
        >
          <ListItemIcon sx={{ minWidth: 40 }}>
            <ExitToAppIcon sx={{ color: '#ef4444' }} />
          </ListItemIcon>
          <ListItemText primary="Logout" primaryTypographyProps={{ fontWeight: 600 }} />
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
          bgcolor: 'background.default', // Transparent/matching bg
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
          backdropFilter: 'blur(8px)',
          background: 'rgba(241, 245, 249, 0.8)' // semi-transparent slate-100
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, flexGrow: 1 }}>
            {menuItems.find(item => item.path === location.pathname)?.text || 'Workspace'}
          </Typography>
          
          <IconButton color="inherit" onClick={handleNotificationClick}>
            <Badge badgeContent={unreadCount} color="error">
              <NotificationsIcon />
            </Badge>
          </IconButton>
          <Popover
            open={open}
            anchorEl={anchorEl}
            onClose={handleNotificationClose}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'right',
            }}
            transformOrigin={{
              vertical: 'top',
              horizontal: 'right',
            }}
          >
            <Box sx={{ width: 320, maxHeight: 400, overflow: 'auto' }}>
              <Box sx={{ p: 2, borderBottom: '1px solid #e2e8f0' }}>
                <Typography variant="subtitle1" fontWeight="bold">Notifications</Typography>
              </Box>
              <List>
                {notifications.length === 0 ? (
                  <ListItem>
                    <ListItemText primary="No notifications" />
                  </ListItem>
                ) : (
                  notifications.map((n) => (
                    <ListItem key={n.id} sx={{ bgcolor: n.is_read ? 'transparent' : '#fefce8' }}>
                      <ListItemText 
                        primary={n.content} 
                        secondary={new Date(n.created_at).toLocaleString()}
                        primaryTypographyProps={{ fontSize: '0.9rem', fontWeight: n.is_read ? 400 : 600 }}
                        secondaryTypographyProps={{ fontSize: '0.75rem' }}
                      />
                    </ListItem>
                  ))
                )}
              </List>
            </Box>
          </Popover>
        </Toolbar>
      </AppBar>
      
      <Box
        component="nav"
        sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, borderRight: 'none', boxShadow: 4 },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { 
              boxSizing: 'border-box', 
              width: drawerWidth, 
              borderRight: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper'
            },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      
      <Box
        component="main"
        sx={{ 
          flexGrow: 1, 
          p: 3, 
          width: { sm: `calc(100% - ${drawerWidth}px)` }, 
          mt: 8 // Toolbar height
        }}
      >
        {children}
      </Box>
    </Box>
  );
};

export default Layout;