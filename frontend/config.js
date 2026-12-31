// The Vercel site calls the Render API. On a PC, Express serves both, so the URL stays empty.
window.REVISA_API_URL = window.location.hostname.endsWith('.vercel.app')
  ? 'https://revisa-api-fdq9.onrender.com'
  : '';
