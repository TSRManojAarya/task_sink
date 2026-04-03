import React, { useEffect, useState, useRef } from 'react';
import { Box, TextField, IconButton, List, ListItem, ListItemText, Typography, Avatar } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import { useSocket } from '../context/SocketContext';
import { useAuthStore } from '../store/authStore';
import api from '../api';

interface Message {
  id: number;
  project_id: number;
  user_id: number;
  username: string;
  content: string;
  created_at: string;
}

const ChatPanel = ({ projectId }: { projectId: number }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const { socket } = useSocket();
  const { user } = useAuthStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchMessages = async () => {
      const res = await api.get(`/projects/${projectId}/messages`);
      setMessages(Array.isArray(res.data) ? res.data : []);
    };
    fetchMessages();
  }, [projectId]);

  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg: Message) => {
      if (msg.project_id === projectId) { // Ensure it's for this project (though room logic handles this)
         setMessages((prev) => [...prev, msg]);
      }
    };

    socket.on('newMessage', handleNewMessage);

    return () => {
      socket.off('newMessage', handleNewMessage);
    };
  }, [socket, projectId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || !socket) return;
    socket.emit('sendMessage', { projectId, content: input });
    setInput('');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <List sx={{ flexGrow: 1, overflow: 'auto' }}>
        {messages.map((msg) => (
          <ListItem key={msg.id} alignItems="flex-start">
            <ListItemText
              primary={
                <Typography variant="subtitle2" color={msg.user_id === user?.id ? 'primary' : 'textPrimary'}>
                  {msg.username}
                </Typography>
              }
              secondary={msg.content}
            />
          </ListItem>
        ))}
        <div ref={bottomRef} />
      </List>
      <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Type a message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
        />
        <IconButton color="primary" onClick={handleSend}>
          <SendIcon />
        </IconButton>
      </Box>
    </Box>
  );
};

export default ChatPanel;
