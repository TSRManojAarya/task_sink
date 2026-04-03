import React, { useEffect, useState } from 'react';
import { Container, Typography, Grid, Card, CardContent, CardActions, Button, IconButton, TextField, Dialog, DialogTitle, DialogContent, DialogActions, Box, Fab, Menu, MenuItem } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PaletteIcon from '@mui/icons-material/Palette';
import api from '../api';

interface Note {
  id: number;
  title: string;
  content: string;
  color: string;
  updated_at: string;
}

const colors = [
  '#ffffff', // White
  '#f28b82', // Red
  '#fbbc04', // Orange
  '#fff475', // Yellow
  '#f3e8ff', // Light Purple
  '#fae8ff', // Fuchsia
  '#ffe4e6', // Rose
  '#fce7f3', // Pink
  '#d7aefb', // Purple
  '#e6c9a8', // Brown
  '#e8eaed', // Grey
];

const Notes = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [open, setOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  
  // Form State
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState('#ffffff');

  const fetchNotes = async () => {
    try {
      const res = await api.get('/notes');
      setNotes(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  const handleOpen = (note?: Note) => {
    if (note) {
      setEditingNote(note);
      setTitle(note.title);
      setContent(note.content);
      setColor(note.color);
    } else {
      setEditingNote(null);
      setTitle('');
      setContent('');
      setColor('#ffffff');
    }
    setOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingNote) {
        await api.put(`/notes/${editingNote.id}`, { title, content, color });
      } else {
        await api.post('/notes', { title, content, color });
      }
      setOpen(false);
      fetchNotes();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/notes/${id}`);
      fetchNotes();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 4 }}>
      <Typography variant="h4" gutterBottom sx={{ fontWeight: 'bold', mb: 4 }}>
        My Notes
      </Typography>

      <Grid container spacing={3}>
        {notes.map((note) => (
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={note.id}>
            <Card sx={{ 
              bgcolor: note.color, 
              height: '100%', 
              display: 'flex', 
              flexDirection: 'column',
              transition: 'transform 0.2s, box-shadow 0.2s',
              '&:hover': {
                transform: 'translateY(-4px)',
                boxShadow: '0 4px 8px rgba(0,0,0,0.1)'
              }
            }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                  {note.title}
                </Typography>
                <Typography variant="body2" style={{ whiteSpace: 'pre-wrap' }}>
                  {note.content}
                </Typography>
              </CardContent>
              <CardActions sx={{ justifyContent: 'flex-end', opacity: 0.8 }}>
                <IconButton size="small" onClick={() => handleOpen(note)}>
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" onClick={() => handleDelete(note.id)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Fab 
        color="primary" 
        aria-label="add" 
        sx={{ position: 'fixed', bottom: 32, right: 32 }} 
        onClick={() => handleOpen()}
      >
        <AddIcon />
      </Fab>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingNote ? 'Edit Note' : 'New Note'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField
              placeholder="Title"
              fullWidth
              variant="standard"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              InputProps={{ style: { fontSize: '1.25rem', fontWeight: 600 } }}
            />
            <TextField
              placeholder="Take a note..."
              fullWidth
              multiline
              minRows={4}
              variant="standard"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              InputProps={{ disableUnderline: true }}
            />
            <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
              {colors.map((c) => (
                <Box
                  key={c}
                  onClick={() => setColor(c)}
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    bgcolor: c,
                    cursor: 'pointer',
                    border: color === c ? '2px solid #000' : '1px solid #e0e0e0',
                  }}
                />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Close</Button>
          <Button onClick={handleSave} variant="contained" disabled={!title && !content}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Notes;
