const axios = require('axios');
const fs = require('fs');
const path = require('path');

const ELEVENLABS_API_URL = 'https://api.elevenlabs.io/v1';
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';

async function textToSpeech(text, outputFileName) {
  if (!process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_API_KEY.trim() === '') {
    console.warn('ElevenLabs API key not set — skipping TTS');
    return null;
  }

  try {
    const response = await axios.post(
      `${ELEVENLABS_API_URL}/text-to-speech/${VOICE_ID}`,
      {
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.4,
          use_speaker_boost: true
        }
      },
      {
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': process.env.ELEVENLABS_API_KEY.trim(),
        },
        responseType: 'arraybuffer'
      }
    );

    const outputDir = path.join(__dirname, '..', 'uploads', 'audio');
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    const filePath = path.join(outputDir, `${outputFileName}.mp3`);
    fs.writeFileSync(filePath, response.data);

    return `/uploads/audio/${outputFileName}.mp3`;
  } catch (error) {
    const errData = error.response?.data;
    if (Buffer.isBuffer(errData)) {
      console.error('ElevenLabs TTS error:', errData.toString('utf8'));
    } else {
      console.error('ElevenLabs TTS error:', errData || error.message);
    }
    return null;
  }
}

async function getVoices() {
  if (!process.env.ELEVENLABS_API_KEY) return [];
  const response = await axios.get(`${ELEVENLABS_API_URL}/voices`, {
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY.trim() }
  });
  return response.data.voices;
}

module.exports = { textToSpeech, getVoices };