const candidatesDb = [
  // Mumbai Constituency
  {
    id: 'C001',
    name: 'Rajesh Modi',
    party: 'Bharatiya Janata Party',
    party_symbol: 'Lotus',
    constituency: 'Mumbai',
    age: 45,
    experience: 'Former MLA, 10 years',
    manifesto: 'Development, Infrastructure, Employment',
    image: '/images/candidates/rajesh-modi.jpg'
  },
  {
    id: 'C002',
    name: 'Mahesh Gandhi',
    party: 'Indian National Congress',
    party_symbol: 'Hand',
    constituency: 'Mumbai',
    age: 38,
    experience: 'Social Worker, 8 years',
    manifesto: 'Education, Healthcare, Women Empowerment',
    image: '/images/candidates/mahesh-gandhi.jpg'
  },
  {
    id: 'C003',
    name: 'Ramesh Patil',
    party: 'Shiv Sena',
    party_symbol: 'Bow and Arrow',
    constituency: 'Mumbai',
    age: 50,
    experience: 'Former Corporator, 12 years',
    manifesto: 'Marathi Pride, Local Development, Culture',
    image: '/images/candidates/ramesh-patil.jpg'
  },
  {
    id: 'C004',
    name: 'Sadanand Kelkar',
    party: 'Nationalist Congress Party',
    party_symbol: 'Clock',
    constituency: 'Mumbai',
    age: 42,
    experience: 'Engineer, 5 years',
    manifesto: 'Clean Politics, Transparency, Anti-Corruption',
    image: '/images/candidates/sadanand-kelkar.jpg'
  },

  // Kalyan Constituency
  {
    id: 'C005',
    name: 'Suresh Naik',
    party: 'Bharatiya Janata Party',
    party_symbol: 'Lotus',
    constituency: 'Kalyan',
    age: 48,
    experience: 'Businessman, 15 years',
    manifesto: 'Industrial Growth, Employment, Infrastructure',
    image: '/images/candidates/suresh-naik.jpg'
  },
  {
    id: 'C006',
    name: 'Rohit Verma',
    party: 'Indian National Congress',
    party_symbol: 'Hand',
    constituency: 'Kalyan',
    age: 35,
    experience: 'Teacher, 6 years',
    manifesto: 'Education Reform, Healthcare, Social Justice',
    image: '/images/candidates/rohit-verma.jpg'
  },
  {
    id: 'C007',
    name: 'Ashok Thakur',
    party: 'Shiv Sena',
    party_symbol: 'Bow and Arrow',
    constituency: 'Kalyan',
    age: 44,
    experience: 'Social Activist, 9 years',
    manifesto: 'Women Safety, Local Issues, Development',
    image: '/images/candidates/ashok-thakur.jpg'
  },
  {
    id: 'C008',
    name: 'Manohar Bhosale',
    party: 'Nationalist Congress Party',
    party_symbol: 'Clock',
    constituency: 'Kalyan',
    age: 40,
    experience: 'Doctor, 7 years',
    manifesto: 'Healthcare Access, Clean Water, Education',
    image: '/images/candidates/manohar-bhosale.jpg'
  },

  // Navi Mumbai Constituency
  {
    id: 'C009',
    name: 'Amit Deshmukh',
    party: 'Bharatiya Janata Party',
    party_symbol: 'Lotus',
    constituency: 'Navi Mumbai',
    age: 46,
    experience: 'Former MP, 8 years',
    manifesto: 'Smart City, Technology, Growth',
    image: '/images/candidates/amit-deshmukh.jpg'
  },
  {
    id: 'C010',
    name: 'Sunil Mehta',
    party: 'Indian National Congress',
    party_symbol: 'Hand',
    constituency: 'Navi Mumbai',
    age: 33,
    experience: 'Lawyer, 5 years',
    manifesto: 'Legal Reforms, Youth Development, Equality',
    image: '/images/candidates/sunil-mehta.jpg'
  },
  {
    id: 'C011',
    name: 'Prakash Jadhav',
    party: 'Shiv Sena',
    party_symbol: 'Bow and Arrow',
    constituency: 'Navi Mumbai',
    age: 47,
    experience: 'Former Mayor, 10 years',
    manifesto: 'Urban Development, Heritage, Local Governance',
    image: '/images/candidates/prakash-jadhav.jpg'
  },
  {
    id: 'C012',
    name: 'Deepak Shinde',
    party: 'Nationalist Congress Party',
    party_symbol: 'Clock',
    constituency: 'Navi Mumbai',
    age: 39,
    experience: 'IT Professional, 6 years',
    manifesto: 'Digital India, Innovation, Transparency',
    image: '/images/candidates/deepak-shinde.jpg'
  },

  // Panvel Constituency
  {
    id: 'C013',
    name: 'Vijay Kulkarni',
    party: 'Bharatiya Janata Party',
    party_symbol: 'Lotus',
    constituency: 'Panvel',
    age: 52,
    experience: 'Former Minister, 12 years',
    manifesto: 'Rural Development, Agriculture, Connectivity',
    image: '/images/candidates/vijay-kulkarni.jpg'
  },
  {
    id: 'C014',
    name: 'Anil Choudhary',
    party: 'Indian National Congress',
    party_symbol: 'Hand',
    constituency: 'Panvel',
    age: 41,
    experience: 'NGO Worker, 8 years',
    manifesto: 'Rural Healthcare, Education, Women Rights',
    image: '/images/candidates/anil-choudhary.jpg'
  },
  {
    id: 'C015',
    name: 'Santosh Pawar',
    party: 'Shiv Sena',
    party_symbol: 'Bow and Arrow',
    constituency: 'Panvel',
    age: 43,
    experience: 'Village Head, 7 years',
    manifesto: 'Village Development, Tourism, Cultural Heritage',
    image: '/images/candidates/santosh-pawar.jpg'
  },
  {
    id: 'C016',
    name: 'Govind More',
    party: 'Nationalist Congress Party',
    party_symbol: 'Clock',
    constituency: 'Panvel',
    age: 36,
    experience: 'Farmer Leader, 4 years',
    manifesto: 'Farmers Welfare, Organic Farming, Water Conservation',
    image: '/images/candidates/govind-more.jpg'
  }
];

const findCandidatesByConstituency = (constituency) => {
  const candidates = candidatesDb.filter(candidate => 
    candidate.constituency.toLowerCase() === constituency.toLowerCase()
  );
  
  // Add NOTA option to each constituency
  candidates.push({
    id: `NOTA_${constituency.replace(/\s+/g, '_').toUpperCase()}`,
    name: 'None of the Above (NOTA)',
    party: 'Independent',
    party_symbol: 'NOTA',
    constituency: constituency,
    age: null,
    experience: 'Voter\'s choice to reject all candidates',
    manifesto: 'Express dissatisfaction with all contesting candidates',
    image: '/images/candidates/nota.jpg'
  });
  
  return candidates;
};

const findCandidateById = (candidateId) =>
  candidatesDb.find(candidate => candidate.id === candidateId);

const getAllCandidates = () => candidatesDb;

module.exports = { 
  candidatesDb, 
  findCandidatesByConstituency, 
  findCandidateById, 
  getAllCandidates 
};
