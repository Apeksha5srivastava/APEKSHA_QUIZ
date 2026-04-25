const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.static('public'));
app.use(express.json());

// Store quiz state
let quizState = {
  isActive: false,
  currentQuestion: null,
  questions: [],
  participants: {},
  answers: {},
  scores: {}
};

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/participant.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'participant.html'));
});

// API endpoints
app.get('/api/quiz-state', (req, res) => {
  res.json(quizState);
});

app.post('/api/questions', (req, res) => {
  const question = req.body;
  question.id = Date.now().toString();
  quizState.questions.push(question);
  io.emit('questions-updated', quizState.questions);
  res.json({ success: true, question });
});

app.get('/api/questions', (req, res) => {
  res.json(quizState.questions);
});

app.delete('/api/questions/:id', (req, res) => {
  quizState.questions = quizState.questions.filter(q => q.id !== req.params.id);
  io.emit('questions-updated', quizState.questions);
  res.json({ success: true });
});

// Socket.io events
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Send current quiz state to connected user
  socket.emit('quiz-state', quizState);

  // Admin: Start quiz
  socket.on('start-quiz', (data) => {
    if (quizState.questions.length > 0) {
      quizState.isActive = true;
      quizState.currentQuestion = 0;
      quizState.answers = {};
      io.emit('quiz-started', quizState.questions[0]);
    }
  });

  // Admin: Next question
  socket.on('next-question', () => {
    if (quizState.isActive && quizState.currentQuestion < quizState.questions.length - 1) {
      quizState.currentQuestion++;
      quizState.answers = {};
      io.emit('question-changed', {
        question: quizState.questions[quizState.currentQuestion],
        questionNumber: quizState.currentQuestion + 1,
        totalQuestions: quizState.questions.length
      });
    }
  });

  // Admin: End quiz
  socket.on('end-quiz', () => {
    quizState.isActive = false;
    const finalScores = Object.entries(quizState.scores)
      .map(([name, score]) => ({ name, score }))
      .sort((a, b) => b.score - a.score);
    io.emit('quiz-ended', finalScores);
  });

  // Participant: Join quiz
  socket.on('join-quiz', (name) => {
    socket.participantName = name;
    quizState.participants[socket.id] = name;
    quizState.scores[name] = 0;
    io.emit('participant-joined', {
      name,
      totalParticipants: Object.keys(quizState.participants).length
    });
  });

  // Participant: Submit answer
  socket.on('submit-answer', (answer) => {
    const question = quizState.questions[quizState.currentQuestion];
    if (question && answer.optionIndex !== undefined) {
      quizState.answers[socket.participantName] = {
        answer: answer.optionIndex,
        correct: answer.optionIndex === question.correctAnswer
      };

      // Update score
      if (answer.optionIndex === question.correctAnswer) {
        quizState.scores[socket.participantName] = (quizState.scores[socket.participantName] || 0) + 10;
      }

      // Emit leaderboard update
      const leaderboard = Object.entries(quizState.scores)
        .map(([name, score]) => ({ name, score }))
        .sort((a, b) => b.score - a.score);

      io.emit('leaderboard-updated', leaderboard);
      io.emit('answer-submitted', {
        participantName: socket.participantName,
        isCorrect: quizState.answers[socket.participantName].correct
      });
    }
  });

  // Support: Send message
  socket.on('support-message', (data) => {
    io.emit('support-message-received', {
      from: data.from || 'Anonymous',
      message: data.message,
      timestamp: new Date()
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    delete quizState.participants[socket.id];
    console.log(`User disconnected: ${socket.id}`);
  });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Admin Panel: http://localhost:${PORT}/admin.html`);
  console.log(`Participant: http://localhost:${PORT}/participant.html`);
});
