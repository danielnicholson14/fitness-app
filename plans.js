// The workouts. Change them here.
// gym name, home name, sets, reps, starting weight in lb (0 = bodyweight), cue
const MOVES = {
  warm: ['Easy warm-up', 'Easy warm-up', 0, 0, 0, 'Bike, row or brisk walk. Finish with a few bodyweight squats and hip hinges.'],
  squat: ['Goblet squat', 'Goblet squat, dumbbell or backpack', 2, 10, 30, 'Hold the weight at your chest. Sit down between your hips and keep your heels planted.'],
  rdl: ['Romanian deadlift', 'Romanian deadlift, dumbbells or backpack', 2, 10, 50, 'Push your hips back with soft knees. Stop when your hamstrings pull tight.'],
  row: ['Seated row', 'One-arm backpack row', 2, 10, 60, 'Pull your elbows to your ribs and pause for a second.'],
  hip: ['Hip thrust', 'Glute bridge', 2, 10, 65, 'Chin tucked. Squeeze at the top and keep your ribs down.'],
  bug: ['Dead bug', 'Dead bug', 2, 8, 0, '8 each side. Press your lower back into the floor the whole time.']
};
const PLANS = {
  full: { n: 'Full body', m: 30, x: ['warm', 'squat', 'rdl', 'row', 'hip', 'bug'] },
  quick: { n: 'Quick version', m: 10, x: ['squat', 'row', 'bug'] }
};
const OTHER = ['Soccer', 'Easy run', 'Walk', 'Golf', 'Skating', 'Other'];
