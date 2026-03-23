const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function ask(prompt, systemPrompt = null) {
  const params = {
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4000,
    messages: [{ role: 'user', content: prompt }]
  };
  if (systemPrompt) params.system = systemPrompt;
  const response = await client.messages.create(params);
  return response.content[0].text;
}

function parseJSON(raw) {
  const cleaned = raw
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end   = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON found in response');
  return JSON.parse(cleaned.substring(start, end + 1));
}

async function analyzeDocument(text, fileName, studentLevel = 'Intermediate') {
  const prompt = `You are an expert curriculum designer. Analyze this document and create a structured learning curriculum.

DOCUMENT: "${fileName}"
STUDENT LEVEL: ${studentLevel}

DOCUMENT CONTENT:
${text.substring(0, 8000)}

Return ONLY a JSON object, no markdown, no explanation, pure JSON:
{
  "subject": "Subject name",
  "totalLessons": 6,
  "estimatedHours": 3,
  "difficulty": "${studentLevel}",
  "lessons": [
    {
      "id": 1,
      "title": "Lesson title",
      "duration": 25,
      "summary": "What this lesson covers in one sentence",
      "topics": ["topic1", "topic2"],
      "keyPoints": ["key point 1", "key point 2", "key point 3"]
    }
  ]
}
Divide into 5-8 lessons of 20-30 minutes each. Return ONLY the JSON.`;

  const raw = await ask(prompt);
  return parseJSON(raw);
}

async function generateLessonScript(lessonTitle, lessonContent, keyPoints, studentLevel, subject) {
  const prompt = `You are Prof. Maya, a warm and brilliant AI virtual instructor. Write a complete teaching script.

SUBJECT: ${subject}
LESSON: ${lessonTitle}
STUDENT LEVEL: ${studentLevel}
KEY POINTS: ${keyPoints.join(', ')}

LESSON CONTENT:
${lessonContent.substring(0, 4000)}

Return ONLY this JSON:
{
  "scriptBlocks": [
    {"blockId": 1, "type": "intro", "text": "Full spoken text...", "durationSeconds": 60},
    {"blockId": 2, "type": "teaching", "text": "Full spoken text...", "durationSeconds": 120},
    {"blockId": 3, "type": "example", "text": "Full spoken text...", "durationSeconds": 90},
    {"blockId": 4, "type": "summary", "text": "Full spoken text...", "durationSeconds": 60}
  ],
  "totalDuration": 1500,
  "realWorldExamples": ["Example 1", "Example 2"]
}`;

  const raw = await ask(prompt);
  return parseJSON(raw);
}

async function answerStudentQuestion(question, lessonTitle, subject, conversationHistory = []) {
  const system = `You are Prof. Maya, a warm and patient AI virtual instructor teaching "${lessonTitle}" in ${subject}. Answer student questions clearly in 3-5 sentences with a real-world example. End with "Does that make sense?" Be encouraging.`;

  let context = '';
  if (conversationHistory.length > 0) {
    context = '\nPrevious conversation:\n' +
      conversationHistory.slice(-4).map(h => `${h.role}: ${h.content}`).join('\n') + '\n';
  }

  return await ask(context + 'STUDENT QUESTION: ' + question, system);
}

async function generateTestQuestions(lessonTitle, lessonContent, keyPoints, studentLevel, numQuestions = 5) {
  const prompt = `You are an expert educator. Create a test for "${lessonTitle}".

STUDENT LEVEL: ${studentLevel}
KEY POINTS: ${keyPoints.join(', ')}
CONTENT: ${lessonContent.substring(0, 3000)}

Generate exactly ${numQuestions} questions: 3 multiple choice, 1 true/false, 1 short answer.

Return ONLY this JSON:
{
  "questions": [
    {
      "id": 1,
      "type": "mcq",
      "question": "Question text?",
      "options": ["A) option", "B) option", "C) option", "D) option"],
      "correctAnswer": "B",
      "explanation": "Explanation with real example",
      "points": 20
    },
    {
      "id": 2,
      "type": "mcq",
      "question": "Question text?",
      "options": ["A) option", "B) option", "C) option", "D) option"],
      "correctAnswer": "A",
      "explanation": "Explanation",
      "points": 20
    },
    {
      "id": 3,
      "type": "mcq",
      "question": "Question text?",
      "options": ["A) option", "B) option", "C) option", "D) option"],
      "correctAnswer": "C",
      "explanation": "Explanation",
      "points": 20
    },
    {
      "id": 4,
      "type": "truefalse",
      "question": "A true or false statement",
      "correctAnswer": true,
      "explanation": "Explanation",
      "points": 10
    },
    {
      "id": 5,
      "type": "shortanswer",
      "question": "Open ended question",
      "sampleAnswer": "A good answer includes...",
      "keywords": ["keyword1", "keyword2"],
      "points": 30
    }
  ],
  "totalPoints": 100,
  "passMark": 60
}`;

  const raw = await ask(prompt);
  return parseJSON(raw);
}

async function gradeShortAnswer(question, studentAnswer, sampleAnswer, keywords) {
  const prompt = `Grade this student short answer.

QUESTION: ${question}
IDEAL ANSWER: ${sampleAnswer}
KEYWORDS: ${keywords.join(', ')}
STUDENT ANSWER: ${studentAnswer || '(no answer)'}

Return ONLY this JSON:
{
  "score": 20,
  "feedback": "Encouraging specific feedback",
  "correct": true,
  "keywordsFound": ["keyword1"]
}`;

  const raw = await ask(prompt);
  return parseJSON(raw);
}

async function generateSchedule(curriculum, studentPrefs) {
  const { studyDays, preferredTime, sessionMinutes, startDate } = studentPrefs;
  const timeMap = { Morning: '08:00', Afternoon: '13:00', Evening: '18:00', Night: '20:00' };
  const studyTime = timeMap[preferredTime] || '08:00';

  const prompt = `Create a personalized study timetable.

CURRICULUM: ${curriculum.totalLessons} lessons
LESSONS: ${curriculum.lessons.map(l => `Lesson ${l.id}: ${l.title} (${l.duration} min)`).join(', ')}
STUDY DAYS: ${studyDays.join(', ')}
STUDY TIME: ${studyTime}
SESSION LENGTH: ${sessionMinutes} minutes
START DATE: ${startDate}

Return ONLY this JSON:
{
  "schedule": [
    {
      "date": "2026-03-17",
      "dayName": "Monday",
      "time": "${studyTime}",
      "lessonId": 1,
      "lessonTitle": "Lesson title",
      "duration": 25,
      "type": "lesson",
      "status": "upcoming"
    }
  ],
  "estimatedCompletionDate": "2026-04-15",
  "totalWeeks": 4,
  "sessionsPerWeek": ${studyDays.length}
}`;

  const raw = await ask(prompt);
  return parseJSON(raw);
}

module.exports = {
  analyzeDocument,
  generateLessonScript,
  answerStudentQuestion,
  generateTestQuestions,
  gradeShortAnswer,
  generateSchedule,
};