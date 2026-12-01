export default function handler(req, res) {
  try {
    const rawStartUrl = typeof req.query?.start_url === 'string' ? req.query.start_url : '/';
    // Strict same-origin relative path check to prevent open-redirect in start_url
    const safeStartPath =
      rawStartUrl.startsWith('/') && !rawStartUrl.startsWith('//') ? rawStartUrl : '/';

    const appName =
      typeof req.query?.name === 'string' && req.query.name.trim()
        ? req.query.name.trim().slice(0, 80)
        : 'SMART ROOM - Madrasa Management System';

    const shortName =
      typeof req.query?.short_name === 'string' && req.query.short_name.trim()
        ? req.query.short_name.trim().slice(0, 30)
        : 'SMART ROOM';

    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const origin = host ? `${proto}://${host}` : '';

    const manifest = {
      id: origin ? `${origin}${safeStartPath}` : safeStartPath,
      name: appName,
      short_name: shortName,
      description: 'Real-time Madrasa Management System for Sadar Usthads, Teachers, and Students',
      start_url: safeStartPath,
      scope: '/',
      display: 'standalone',
      background_color: '#071326',
      theme_color: '#042F24',
      orientation: 'portrait-primary',
      icons: [
        {
          src: '/logo-icon.jpg',
          sizes: '192x192',
          type: 'image/jpeg',
          purpose: 'any maskable'
        },
        {
          src: '/logo-icon.jpg',
          sizes: '512x512',
          type: 'image/jpeg',
          purpose: 'any maskable'
        }
      ]
    };

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.status(200).send(JSON.stringify(manifest, null, 2));
  } catch (err) {
    res.status(200).json({
      name: 'SMART ROOM - Madrasa Management System',
      short_name: 'SMART ROOM',
      start_url: '/',
      display: 'standalone',
      background_color: '#071326',
      theme_color: '#042F24',
      icons: [
        {
          src: '/logo-icon.jpg',
          sizes: '192x192',
          type: 'image/jpeg',
          purpose: 'any maskable'
        },
        {
          src: '/logo-icon.jpg',
          sizes: '512x512',
          type: 'image/jpeg',
          purpose: 'any maskable'
        }
      ]
    });
  }
}
