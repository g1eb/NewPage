export const AFFIRMATIONS = [
  'You are capable of more than you know.',
  'One small step is still a step forward.',
  'Today is a good day to begin.',
  'You have handled hard things before.',
  'Your work matters to someone.',
  'Progress, not perfection.',
  'You are allowed to take your time.',
  'Curiosity will carry you far today.',
  'You bring something no one else can.',
  'Breathe. You are right where you need to be.',
  'Good things grow from steady effort.',
  'You can do the next right thing.',
  'Rest is part of the work.',
  'Your ideas deserve to be heard.',
  'Be as kind to yourself as you are to others.',
  'You are learning, and that counts.',
  'Focus on what you can shape today.',
  'Small wins add up.',
];

export const pickAffirmation = () => AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)];
