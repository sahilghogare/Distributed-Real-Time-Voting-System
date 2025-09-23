// Demo in-memory users database referenced by voter_id

export const usersDb = [
  {
    voter_id: 'Voter001',
    full_name: 'Nikhil Patil',
    dob: '2005-01-01',
    age: 20,
    constituency: 'Mumbai',
    mobile: '9136540120'
  },
  {
    voter_id: 'Voter002',
    full_name: 'Sohan Kumar',
    dob: '2005-01-01',
    age: 20,
    constituency: 'Kalyan',
    mobile: '9970892564'
  },
  {
    voter_id: 'Voter003',
    full_name: 'Sahil Ghogare',
    dob: '2005-01-01',
    age: 20,
    constituency: 'Navi Mumbai',
    mobile: '9653152861'
  },
  {
    voter_id: 'Voter004',
    full_name: 'Soham Kholapure',
    dob: '2005-01-01',
    age: 20,
    constituency: 'Navi Mumbai',
    mobile: '9322155954'
  },
  {
    voter_id: 'Voter005',
    full_name: 'Anushka Unde',
    dob: '2005-01-01',
    age: 20,
    constituency: 'Panvel',
    mobile: '9326601987'
  }
];

export const findUserByVoterId = (voterId) =>
  usersDb.find((u) => u.voter_id.toLowerCase() === String(voterId).toLowerCase());


