// Demo in-memory users database referenced by voter_id

export const usersDb = [
  {
    voter_id: 'Voter001',
    full_name: 'Rajesh Kumar',
    dob: '2005-01-01',
    age: 20,
    gender: 'Male',
    constituency: 'Mumbai',
    mobile: '9876543201'
  },
  {
    voter_id: 'Voter002',
    full_name: 'Priya Sharma',
    dob: '2005-01-01',
    age: 20,
    gender: 'Female',
    constituency: 'Kalyan',
    mobile: '9876543202'
  },
  {
    voter_id: 'Voter003',
    full_name: 'Amit Patel',
    dob: '2005-01-01',
    age: 20,
    gender: 'Male',
    constituency: 'Navi Mumbai',
    mobile: '9876543203'
  },
  {
    voter_id: 'Voter004',
    full_name: 'Sneha Desai',
    dob: '2005-01-01',
    age: 20,
    gender: 'Female',
    constituency: 'Navi Mumbai',
    mobile: '9876543204'
  },
  {
    voter_id: 'Voter005',
    full_name: 'Vikram Singh',
    dob: '2005-01-01',
    age: 20,
    gender: 'Male',
    constituency: 'Panvel',
    mobile: '9876543205'
  }
];

export const findUserByVoterId = (voterId) =>
  usersDb.find((u) => u.voter_id.toLowerCase() === String(voterId).toLowerCase());


