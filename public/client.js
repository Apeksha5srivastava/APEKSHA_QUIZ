// ===========================
// SHARED SOCKET.IO CLIENT
// ===========================

const socket = io();
let currentRole = null; // 'admin' or 'participant'
let quizState = {};
let selectedAnswer = null;

// ===========================
// ADMIN FUNCTIONS
// ===========================

function initializeAdmin() {
  if (window.location.pathname.includes('admin')) {
    currentRole = 'admin';
    setupAdminEventListeners();
    loadQuestions();
    socket.emit('admin-connected');
  }
}

function setupAdminEventListeners() {
  const addQuestionBtn = document.getElementById('addQuestionBtn');
  const startQuizBtn = document.getElementById('startQuizBtn');
  const nextQuestionBtn = document.getElementById('nextQuestionBtn');
  const endQuizBtn = document.getElementById('endQuizBtn');

  if (addQuestionBtn) addQuestionBtn.addEventListener('click', addQuestion);
  if (startQuizBtn) startQuizBtn.addEventListener('click', () => socket.emit('start-quiz'));
  if (nextQuestionBtn) nextQuestionBtn.addEventListener('click', () => socket.emit('next-question'));
  if (endQuizBtn) endQuizBtn.addEventListener('click', () => socket.emit('end-quiz'));
}

function addQuestion() {
  const questionText = document.getElementById('questionText').value;
  const options = Array.from(document.querySelectorAll('.option-input')).map(input => input.value);
  const correctAnswer = parseInt(document.getElementById('correctAnswer').value);

  if (!questionText || options.some(opt => !opt) || correctAnswer === '') {
    alert('Please fill all fields');
    return;
  }

  const question = {
    text: questionText,
    options: options,
    correctAnswer: correctAnswer
  };

  fetch('/api/questions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(question)
  })
  .then(res => res.json())
  .then(data => {
    document.getElementById('questionText').value = '';
    document.querySelectorAll('.option-input').forEach(input => input.value = '');
    document.getElementById('correctAnswer').value = '';
    loadQuestions();
  });
}

function loadQuestions() {
  fetch('/api/questions')
    .then(res => res.json())
    .then(questions => {
      const list = document.getElementById('questionsList');
      if (questions.length === 0) {
        list.innerHTML = '<p class="empty-state">No questions yet. Add your first question!</p>';
        document.getElementById('startQuizBtn').disabled = true;
      } else {
        list.innerHTML = questions.map(q => `
          <div class="question-item">
            <div class="question-item-text">
              <strong>${q.text}</strong>
              <small>Options: ${q.options.join(', ')}</small>
            </div>
            <button class="delete-btn" onclick="deleteQuestion('${q.id}')">Delete</button>
          </div>
        `).join('');
        document.getElementById('totalQuestions').textContent = questions.length;
        document.getElementById('startQuizBtn').disabled = false;
      }
    });
}

function deleteQuestion(id) {
  if (confirm('Delete this question?')) {
    fetch(`/api/questions/${id}`, { method: 'DELETE' })
      .then(res => res.json())
      .then(() => loadQuestions());
  }
}

// ===========================
// PARTICIPANT FUNCTIONS
// ===========================

function initializeParticipant() {
  if (window.location.pathname.includes('participant')) {
    currentRole = 'participant';
    setupParticipantEventListeners();
  }
}

function setupParticipantEventListeners() {
  const joinBtn = document.getElementById('joinBtn');
  const nameInput = document.getElementById('nameInput');
  const submitAnswerBtn = document.getElementById('submitAnswerBtn');
  const supportBtn = document.getElementById('supportBtn');
  const sendSupportBtn = document.getElementById('sendSupportBtn');
  const closeModal = document.querySelector('.close');

  if (joinBtn) joinBtn.addEventListener('click', joinQuiz);
  if (submitAnswerBtn) submitAnswerBtn.addEventListener('click', submitAnswer);
  if (supportBtn) supportBtn.addEventListener('click', openSupportModal);
  if (closeModal) closeModal.addEventListener('click', closeSupportModal);
  if (sendSupportBtn) sendSupportBtn.addEventListener('click', sendSupportMessage);

  // Tab switching in support modal
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      document.getElementById(e.target.dataset.tab).classList.add('active');
    });
  });

  // Allow Enter to join
  if (nameInput) nameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinQuiz();
  });
}

function joinQuiz() {
  const name = document.getElementById('nameInput').value.trim();
  if (!name) {
    alert('Please enter your name');
    return;
  }

  socket.emit('join-quiz', name);
  document.getElementById('participantName').textContent = name;
  showScreen('waitingScreen');
}

function submitAnswer() {
  if (selectedAnswer === null) {
    alert('Please select an answer');
    return;
  }

  socket.emit('submit-answer', { optionIndex: selectedAnswer });
  document.getElementById('submitAnswerBtn').disabled = true;
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

function openSupportModal() {
  document.getElementById('supportModal').classList.add('open');
}

function closeSupportModal() {
  document.getElementById('supportModal').classList.remove('open');
}

function sendSupportMessage() {
  const message = document.getElementById('supportMessage').value.trim();
  if (!message) {
    alert('Please enter a message');
    return;
  }

  socket.emit('support-message', {
    from: document.getElementById('participantName').textContent,
    message: message
  });

  document.getElementById('supportMessage').value = '';
  document.querySelector('.success-message').style.display = 'block';
  setTimeout(() => {
    document.querySelector('.success-message').style.display = 'none';
  }, 3000);
}

// Close modal when clicking outside
window.addEventListener('click', (e) => {
  const modal = document.getElementById('supportModal');
  if (e.target === modal) {
    closeSupportModal();
  }
});

// ===========================
// SOCKET.IO EVENTS
// ===========================

socket.on('quiz-state', (state) => {
  quizState = state;
  if (currentRole === 'admin') {
    updateAdminUI();
  }
});

socket.on('questions-updated', (questions) => {
  if (currentRole === 'admin') {
    loadQuestions();
  }
});

socket.on('quiz-started', (question) => {
  if (currentRole === 'participant') {
    showScreen('quizScreen');
    displayQuestion(question, 0);
  }
  if (currentRole === 'admin') {
    updateCurrentQuestion(question, 0);
    document.getElementById('startQuizBtn').disabled = true;
    document.getElementById('nextQuestionBtn').disabled = false;
    document.getElementById('endQuizBtn').disabled = false;
    document.getElementById('quizStatus').textContent = 'Active';
  }
});

socket.on('question-changed', (data) => {
  if (currentRole === 'participant') {
    selectedAnswer = null;
    document.getElementById('submitAnswerBtn').disabled = false;
    document.getElementById('feedback').innerHTML = '';
    displayQuestion(data.question, data.questionNumber - 1);
  }
  if (currentRole === 'admin') {
    updateCurrentQuestion(data.question, data.questionNumber - 1);
  }
});

socket.on('quiz-ended', (finalScores) => {
  if (currentRole === 'participant') {
    const myName = document.getElementById('participantName').textContent;
    const myScore = finalScores.find(s => s.name === myName)?.score || 0;
    document.getElementById('finalScore').textContent = myScore;

    const ranksHtml = finalScores.map((score, idx) => {
      const isMe = score.name === myName;
      return `
        <div class="leaderboard-row ${isMe ? 'current' : ''} ${idx < 3 ? 'top-' + (idx + 1) : ''}">
          <div class="rank ${idx === 0 ? 'medal-1' : idx === 1 ? 'medal-2' : idx === 2 ? 'medal-3' : ''}">${idx + 1}</div>
          <div class="name">${score.name}</div>
          <div class="score">${score.score}</div>
        </div>
      `;
    }).join('');

    document.getElementById('finalRanks').innerHTML = ranksHtml;
    showScreen('resultsScreen');
  }

  if (currentRole === 'admin') {
    document.getElementById('quizStatus').textContent = 'Ended';
    document.getElementById('startQuizBtn').disabled = false;
    document.getElementById('nextQuestionBtn').disabled = true;
    document.getElementById('endQuizBtn').disabled = true;
  }
});

socket.on('participant-joined', (data) => {
  if (currentRole === 'admin') {
    document.getElementById('participantCount').textContent = data.totalParticipants;
  }
  if (currentRole === 'participant') {
    document.getElementById('waitingCount').textContent = data.totalParticipants;
  }
});

socket.on('leaderboard-updated', (leaderboard) => {
  if (currentRole === 'admin') {
    updateLeaderboard(leaderboard);
  }
  if (currentRole === 'participant') {
    updateParticipantLeaderboard(leaderboard);
  }
});

socket.on('answer-submitted', (data) => {
  if (currentRole === 'participant' && data.participantName === document.getElementById('participantName').textContent) {
    const feedback = document.getElementById('feedback');
    if (data.isCorrect) {
      feedback.textContent = '✓ Correct!';
      feedback.className = 'feedback correct';
    } else {
      feedback.textContent = '✗ Incorrect';
      feedback.className = 'feedback incorrect';
    }
  }
});

socket.on('support-message-received', (data) => {
  if (currentRole === 'admin') {
    const container = document.getElementById('supportMessages');
    if (container.querySelector('.empty-state')) {
      container.innerHTML = '';
    }
    const messageHtml = `
      <div class="message">
        <div class="message-from">${data.from}</div>
        <div class="message-text">${data.message}</div>
        <div class="message-time">${new Date(data.timestamp).toLocaleTimeString()}</div>
      </div>
    `;
    container.insertAdjacentHTML('insertBefore', messageHtml);
  }
});

// ===========================
// UI UPDATE FUNCTIONS
// ===========================

function displayQuestion(question, questionNum) {
  document.getElementById('questionText').textContent = question.text;
  document.getElementById('questionNumber').textContent = questionNum + 1;
  document.getElementById('totalQuestionCount').textContent = quizState.questions.length;

  const container = document.getElementById('optionsContainer');
  container.innerHTML = question.options.map((option, idx) => `
    <div class="option" data-index="${idx}" onclick="selectOption(${idx})">${option}</div>
  `).join('');

  selectedAnswer = null;
}

function selectOption(index) {
  document.querySelectorAll('.option').forEach(opt => opt.classList.remove('selected'));
  document.querySelector(`[data-index="${index}"]`).classList.add('selected');
  selectedAnswer = index;
  document.getElementById('submitAnswerBtn').disabled = false;
}

function updateLeaderboard(leaderboard) {
  const container = document.getElementById('leaderboardRows');
  const html = leaderboard.map((entry, idx) => `
    <div class="leaderboard-row ${idx < 3 ? 'top-' + (idx + 1) : ''}">
      <div class="rank ${idx === 0 ? 'medal-1' : idx === 1 ? 'medal-2' : idx === 2 ? 'medal-3' : ''}">${idx + 1}</div>
      <div class="name">${entry.name}</div>
      <div class="score">${entry.score}</div>
    </div>
  `).join('');
  container.innerHTML = html || '<p class="empty-state">No scores yet</p>';
}

function updateParticipantLeaderboard(leaderboard) {
  const myName = document.getElementById('participantName').textContent;
  const myRank = leaderboard.findIndex(entry => entry.name === myName);
  const topFive = leaderboard.slice(0, 5);

  document.getElementById('myScore').textContent = leaderboard.find(e => e.name === myName)?.score || 0;

  const html = topFive.map((entry, idx) => {
    const isMe = entry.name === myName;
    return `
      <div class="ranking-item ${isMe ? 'current' : ''}">
        <div>
          <span class="ranking-medal">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '•'}</span>
          <strong>${entry.name}</strong>
        </div>
        <span>${entry.score}</span>
      </div>
    `;
  }).join('');

  document.getElementById('topRanking').innerHTML = html || '<p class="empty-state">No scores yet</p>';
}

function updateCurrentQuestion(question, questionNum) {
  const display = document.getElementById('currentQuestionDisplay');
  display.style.display = 'block';

  document.getElementById('currentQuestionText').textContent = question.text;

  const optionsHtml = question.options.map((opt, idx) => `
    <div class="option-display ${idx === question.correctAnswer ? 'correct' : ''}">${opt}</div>
  `).join('');

  document.getElementById('currentQuestionOptions').innerHTML = optionsHtml;

  const answered = Object.keys(quizState.answers || {}).length;
  document.getElementById('answerStats').textContent = `${answered} participants answered`;
}

function updateAdminUI() {
  document.getElementById('totalQuestions').textContent = quizState.questions?.length || 0;
  document.getElementById('participantCount').textContent = Object.keys(quizState.participants || {}).length;
}
