const axios = require('axios');

async function createAvatarVideo({ audioUrl, scriptText, avatarId, voiceId }) {
  if (!process.env.HEYGEN_API_KEY) {
    console.warn('HeyGen API key not set — using fallback avatar');
    return null;
  }

  try {
    const createResponse = await axios.post(
      'https://api.heygen.com/v2/video/generate',
      {
        video_inputs: [{
          character: {
            type: 'avatar',
            avatar_id: avatarId || process.env.HEYGEN_AVATAR_ID || 'Abigail_expressive_2024112501',
            avatar_style: 'normal'
          },
          voice: audioUrl
            ? { type: 'audio', audio_url: audioUrl }
            : {
                type: 'text',
                input_text: scriptText ? scriptText.substring(0, 4900) : 'Welcome to your lesson.',
                voice_id: voiceId || '2d5b0e6cf36f460aa7fc47e3eee4ba54',
                speed: 1.0
              },
          background: {
            type: 'color',
            value: '#0d0d1a'
          }
        }],
        dimension: { width: 1280, height: 720 },
        aspect_ratio: '16:9',
      },
      {
        headers: {
          'X-Api-Key': process.env.HEYGEN_API_KEY,
          'Content-Type': 'application/json',
        }
      }
    );

    return {
      videoId: createResponse.data.data.video_id,
      status: 'processing'
    };
  } catch (error) {
    console.error('HeyGen create video error:', error.response?.data || error.message);
    return null;
  }
}

async function getVideoStatus(videoId) {
  if (!process.env.HEYGEN_API_KEY) return null;
  try {
    const response = await axios.get(
      `https://api.heygen.com/v1/video_status.get?video_id=${videoId}`,
      { headers: { 'X-Api-Key': process.env.HEYGEN_API_KEY } }
    );
    return response.data.data;
  } catch (error) {
    console.error('HeyGen status error:', error.response?.data || error.message);
    return null;
  }
}

async function listAvatars() {
  if (!process.env.HEYGEN_API_KEY) return [];
  try {
    const response = await axios.get('https://api.heygen.com/v2/avatars', {
      headers: { 'X-Api-Key': process.env.HEYGEN_API_KEY }
    });
    return response.data.data.avatars;
  } catch (error) {
    console.error('HeyGen list avatars error:', error.message);
    return [];
  }
}

module.exports = { createAvatarVideo, getVideoStatus, listAvatars };