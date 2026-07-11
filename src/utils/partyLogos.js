// Utility to map party names to their actual logo files under public/images/party-logos
// The repo provides JPG files with these exact names:
//  - Bharatiya Janata Party logo.jpg
//  - Indian National Congress logo.jpg
//  - Nationalist Congress part logo.jpg
//  - Shivsena logo.jpg
export const getPartyLogo = (partyName) => {
  const key = String(partyName || '').toLowerCase().trim();

  // Normalize common aliases
  const normalized = (
    key === 'bjp' ? 'bharatiya janata party' :
    key === 'congress' ? 'indian national congress' :
    key === 'ncp' ? 'nationalist congress party' :
    key === 'shiv sena' ? 'shivsena' :
    key
  );

  // Map to actual JPGs present in public/images/party-logos/
  const map = {
    'bharatiya janata party': '/images/party-logos/Bharatiya Janata Party logo.jpg',
    'indian national congress': '/images/party-logos/Indian National Congress logo.jpg',
    // Note: filename in repo is "Nationalist Congress part logo.jpg" (typo kept as-is)
    'nationalist congress party': '/images/party-logos/Nationalist Congress part logo.jpg',
    'shivsena': '/images/party-logos/Shivsena logo.jpg',
  };

  return map[normalized] || '';
};

// Get party color for styling
export const getPartyColor = (partyName) => {
  const colorMap = {
    'Bharatiya Janata Party': '#FF9933',
    'BJP': '#FF9933',
    'Indian National Congress': '#19AAED',
    'Congress': '#19AAED',
    'Shiv Sena': '#FF8C00',
    'Nationalist Congress Party': '#00A651',
    'NCP': '#00A651',
    'Independent': '#DC2626',
    'NOTA': '#DC2626'
  };

  return colorMap[partyName] || '#6B7280';
};
