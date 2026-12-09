const allowedPriorities=['high','medium','low'];
function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T12:00:00');return !isNaN(date)&&date.getFullYear()===Number(value.slice(0,4))&&date.getMonth()+1===Number(value.slice(5,7))&&date.getDate()===Number(value.slice(8));}
export function parsePlan(text) {
  if(text.length>300000)throw new Error('This plan is too large. Import fewer than 300 KB at once.');
  const data=globalThis.jsyaml.load(text,{schema:globalThis.jsyaml.JSON_SCHEMA});
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('The plan must contain a tasks list.');
  if(data.goal!=null&&typeof data.goal!=='string')throw new Error('goal must be text.');
  if(!Array.isArray(data.tasks)||!data.tasks.length||data.tasks.length>200)throw new Error('Add between 1 and 200 tasks under tasks:.');
  const tasks=data.tasks.map((task,i)=>{
    const location=`Task ${i+1}`;
    if(!task||typeof task!=='object'||typeof task.title!=='string'||!task.title.trim()||task.title.length>200)throw new Error(`${location}: title is required and must be under 200 characters.`);
    if(task.priority!=null&&!allowedPriorities.includes(task.priority))throw new Error(`${location}: priority must be high, medium, or low.`);
    if(task.due!=null&&!validDate(task.due))throw new Error(`${location}: due must be a real date in YYYY-MM-DD format.`);
    if(task.subtasks!=null&&(!Array.isArray(task.subtasks)||task.subtasks.length>100))throw new Error(`${location}: subtasks must be a list of at most 100 steps.`);
    const subtasks=(task.subtasks||[]).map((step,j)=>{if(!step||typeof step.title!=='string'||!step.title.trim()||step.title.length>200)throw new Error(`${location}, step ${j+1}: a title under 200 characters is required.`);if(!Number.isInteger(step.sessions)||step.sessions<1||step.sessions>20)throw new Error(`${location}, step ${j+1}: sessions must be a whole number from 1 to 20.`);return{title:step.title.trim(),sessions:step.sessions};});
    return{title:task.title.trim(),priority:task.priority||'medium',due:task.due||'',subtasks};
  });
  return{goal:data.goal||'',tasks};
}
export const templates={
  'Exam revision':'goal: Pass the math exam\ntasks:\n  - title: Revise chapter 4\n    priority: high\n    subtasks:\n      - title: Read the summary\n        sessions: 1\n      - title: Solve exercises 1 to 5\n        sessions: 2\n  - title: Practice a past exam\n    priority: medium\n    subtasks:\n      - title: Timed attempt\n        sessions: 3\n',
  'Weekly homework':'goal: Finish this week’s homework\ntasks:\n  - title: Work through the assignment\n    priority: medium\n    subtasks:\n      - title: Read and plan\n        sessions: 1\n      - title: Complete the work\n        sessions: 2\n',
  'Project with deadline':'goal: Finish my project\ntasks:\n  - title: Make a first draft\n    priority: high\n    subtasks:\n      - title: Plan the structure\n        sessions: 1\n      - title: Build the draft\n        sessions: 3\n'};
export const aiPrompt=(goal,date,hours)=>`Make a study plan. Reply with YAML only, no code fences.\nKeys: goal, tasks (title, priority, due, subtasks (title, sessions)).\npriority is high, medium or low. due is YYYY-MM-DD. One session is 25 minutes.\nMy goal: ${goal}\nDeadline: ${date}\nHours per day: ${hours}`;
