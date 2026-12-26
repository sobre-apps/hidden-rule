// Written by tools/evaluate.mjs
export default {
  "studentsPerRule": 400,
  "slip": 0.1,
  "withRule": {
    "adaptive": {
      "students": 15200,
      "found": 0.969,
      "wrongRule": 0.007,
      "noVerdict": 0.025,
      "questions": 4.02
    },
    "paper": {
      "students": 15200,
      "found": 0.877,
      "wrongRule": 0.001,
      "noVerdict": 0.121,
      "questions": 8.68
    },
    "random": {
      "students": 15200,
      "found": 0.686,
      "wrongRule": 0.002,
      "noVerdict": 0.312,
      "questions": 8.68
    }
  },
  "soundStudents": {
    "adaptive": {
      "students": 2400,
      "found": 0.979,
      "wrongRule": 0.001,
      "noVerdict": 0.02,
      "questions": 4.55
    },
    "paper": {
      "students": 2400,
      "found": 0.948,
      "wrongRule": 0.006,
      "noVerdict": 0.045,
      "questions": 8.67
    }
  },
  "guessingStudents": {
    "adaptive": {
      "students": 2400,
      "found": 0.858,
      "wrongRule": 0.09,
      "noVerdict": 0.052,
      "questions": 6.97
    },
    "paper": {
      "students": 2400,
      "found": 0.987,
      "wrongRule": 0.005,
      "noVerdict": 0.009,
      "questions": 8.67
    }
  }
};
