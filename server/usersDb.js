const usersDb = [
  { voter_id: 'Voter001', full_name: 'Rajesh Kumar', dob: '2005-01-01', age: 20, constituency: 'Mumbai', eligibility: true, mobile: '9876543201' },
  { voter_id: 'Voter002', full_name: 'Priya Sharma', dob: '2005-01-01', age: 20, constituency: 'Kalyan', eligibility: false, mobile: '9876543202' },
  { voter_id: 'Voter003', full_name: 'Amit Patel', dob: '2005-01-01', age: 20, constituency: 'Navi Mumbai', eligibility: true, mobile: '9876543203' },
  { voter_id: 'Voter004', full_name: 'Sneha Desai', dob: '2005-01-01', age: 20, constituency: 'Navi Mumbai', eligibility: true, mobile: '9876543204' },
  { voter_id: 'Voter005', full_name: 'Vikram Singh', dob: '2005-01-01', age: 20, constituency: 'Panvel', eligibility: false, mobile: '9876543205' },
  { voter_id: 'Voter007', full_name: 'Ravi Verma', dob: '1999-02-04', age: 26, constituency: 'Mumbai', eligibility: true, mobile: '9876543207' },
];

const findUserByVoterId = (voterId) =>
  usersDb.find((u) => u.voter_id.toLowerCase() === String(voterId).toLowerCase());

module.exports = { usersDb, findUserByVoterId };


