const allowedPriorities=['high','medium','low'];
function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T12:00:00');return !isNaN(date)&&date.getFullYear()===Number(value.slice(0,4))&&date.getMonth()+1===Number(value.slice(5,7))&&date.getDate()===Number(value.slice(8));}
export function parsePlan(text) {
  if(text.length>300000)throw new Error('This plan is too large. Import fewer than 300 KB at once.');
  const data=globalThis.jsyaml.load(text,{schema:globalThis.jsyaml.JSON_SCHEMA});
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('The plan must contain a tasks list.');
  if(data.goal!=null&&typeof data.goal!=='string')throw new Error('goal must be text.');
  let taskCount=0,chapterCount=0;const visited=new Set();
  function readTasks(items=[],prefix=''){
    if(!Array.isArray(items)||items.length>200)throw new Error('tasks must be a list of at most 200 tasks.');
    return items.map((task,i)=>{
    if(++taskCount>200)throw new Error('Import at most 200 tasks across all chapters.');
    const location=`${prefix}Task ${i+1}`;
    if(!task||typeof task!=='object'||typeof task.title!=='string'||!task.title.trim()||task.title.length>200)throw new Error(`${location}: title is required and must be under 200 characters.`);
    if(task.priority!=null&&!allowedPriorities.includes(task.priority))throw new Error(`${location}: priority must be high, medium, or low.`);
    if(task.due!=null&&!validDate(task.due))throw new Error(`${location}: due must be a real date in YYYY-MM-DD format.`);
    if(task.subtasks!=null&&(!Array.isArray(task.subtasks)||task.subtasks.length>100))throw new Error(`${location}: subtasks must be a list of at most 100 steps.`);
    const subtasks=(task.subtasks||[]).map((step,j)=>{if(!step||typeof step.title!=='string'||!step.title.trim()||step.title.length>200)throw new Error(`${location}, step ${j+1}: a title under 200 characters is required.`);if(!Number.isInteger(step.sessions)||step.sessions<1||step.sessions>20)throw new Error(`${location}, step ${j+1}: sessions must be a whole number from 1 to 20.`);return{title:step.title.trim(),sessions:step.sessions};});
    return{title:task.title.trim(),priority:task.priority||'medium',due:task.due||'',subtasks};
    });
  }
  function readChapters(items=[],depth=0){
    if(!Array.isArray(items))throw new Error('chapters must be a list.');
    if(depth>8)throw new Error('Use at most eight levels of chapters.');
    return items.map((chapter,i)=>{
      if(++chapterCount>100)throw new Error('Import at most 100 chapters.');
      if(!chapter||typeof chapter!=='object'||Array.isArray(chapter)||typeof chapter.title!=='string'||!chapter.title.trim()||chapter.title.length>150)throw new Error(`Chapter ${i+1}: a title under 150 characters is required.`);
      if(visited.has(chapter))throw new Error('Chapters cannot refer back to themselves or reuse YAML aliases.');visited.add(chapter);
      return {title:chapter.title.trim(),tasks:readTasks(chapter.tasks,chapter.title+': '),chapters:readChapters(chapter.chapters,depth+1)};
    });
  }
  const tasks=readTasks(data.tasks),chapters=readChapters(data.chapters);
  if(!taskCount&&!chapterCount)throw new Error('Add tasks: or chapters: to your study plan.');
  return{goal:data.goal||'',tasks,chapters};
}
export function planCounts(plan){let tasks=plan.tasks.length,chapters=plan.chapters?.length||0;for(const chapter of plan.chapters||[]){const count=planCounts(chapter);tasks+=count.tasks;chapters+=count.chapters;}return{tasks,chapters};}
export const templates={
  'Module with chapters':'goal: Revise mathematics\nchapters:\n  - title: Sequences\n    tasks:\n      - title: Understand arithmetic sequences\n        priority: high\n        subtasks:\n          - title: Review the lesson\n            sessions: 1\n          - title: Solve practice exercises\n            sessions: 2\n  - title: Functions\n    tasks:\n      - title: Practice derivatives\n        subtasks:\n          - title: Work through examples\n            sessions: 2\n',
  'Exam revision':'goal: Pass the math exam\ntasks:\n  - title: Revise chapter 4\n    priority: high\n    subtasks:\n      - title: Read the summary\n        sessions: 1\n      - title: Solve exercises 1 to 5\n        sessions: 2\n  - title: Practice a past exam\n    priority: medium\n    subtasks:\n      - title: Timed attempt\n        sessions: 3\n',
  'Weekly homework':'goal: Finish this week’s homework\ntasks:\n  - title: Work through the assignment\n    priority: medium\n    subtasks:\n      - title: Read and plan\n        sessions: 1\n      - title: Complete the work\n        sessions: 2\n',
  'Project with deadline':'goal: Finish my project\ntasks:\n  - title: Make a first draft\n    priority: high\n    subtasks:\n      - title: Plan the structure\n        sessions: 1\n      - title: Build the draft\n        sessions: 3\n'};
export const aiPrompt=(goal,date,hours)=>`Make a study plan. Reply with YAML only, no code fences.\nKeys: goal, chapters (title, tasks), and optionally top-level tasks. A chapter may contain nested chapters.\nEach task has title, priority, optional due, and subtasks (title, sessions).\npriority is high, medium or low. due is YYYY-MM-DD. One session is 25 minutes.\nMy goal: ${goal}\nDeadline: ${date}\nHours per day: ${hours}`;
