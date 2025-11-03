// Elements
const taskInput = document.getElementById('taskInput');
const addBtn = document.getElementById('addBtn');
const taskListPending = document.getElementById('taskListPending');
const taskListDone = document.getElementById('taskListDone');
const totalTasks = document.getElementById('totalTasks');
const completedTasks = document.getElementById('completedTasks');
const progressBar = document.getElementById('progressBar');
const toggleTheme = document.getElementById('toggleTheme');
const prioritySel = document.getElementById('priority');
const dueDateInput = document.getElementById('dueDate');

const statusFilter = document.getElementById('statusFilter');
const prioFilter = document.getElementById('prioFilter');
const sortBy = document.getElementById('sortBy');
const searchInput = document.getElementById('search');

const quoteEl = document.getElementById('quote');

// Storage
let tasks = JSON.parse(localStorage.getItem('tasks_pro')) || [];
let darkMode = localStorage.getItem('darkMode') === 'true';

// Init Theme
document.body.classList.toggle('dark', darkMode);
toggleTheme.textContent = darkMode ? '☀️' : '🌙';

// Quote of the Day
const quotes = [
  "Small steps every day lead to big results.",
  "Focus on progress, not perfection.",
  "Done is better than perfect.",
  "Plan it. Do it. Done!",
  "Your future is created by what you do today.",
  "Consistency beats intensity.",
  "One task at a time."
];
function setQuoteOfDay(){
  const d = new Date();
  const idx = (d.getFullYear()*1000 + d.getMonth()*50 + d.getDate()) % quotes.length;
  quoteEl.textContent = "💬 " + quotes[idx];
}
setQuoteOfDay();

// Chart.js setup
let chart;
function refreshChart(){
  const days = [...Array(7)].map((_,i)=>{
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const labels = days.map(d=>d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'}));
  const data = days.map(d=>{
    const dayStr = d.toISOString().slice(0,10);
    return tasks.filter(t=>t.completed && (t.completedAt||"").slice(0,10)===dayStr).length;
  });

  const ctx = document.getElementById('progressChart').getContext('2d');
  if(chart) chart.destroy();
  chart = new Chart(ctx,{
    type:'bar',
    data:{labels,datasets:[{label:'Tasks done', data} ]},
    options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,precision:0}}}
  });
}

// Render
function render(){
  // Filters
  const sFilter = statusFilter.value;
  const pFilter = prioFilter.value;
  const q = (searchInput.value || "").toLowerCase();

  let view = tasks.filter(t=>{
    const matchStatus = sFilter==='all' ? true :
      (sFilter==='active' ? !t.completed : t.completed);
    const matchPrio = pFilter==='all' ? true : t.priority===pFilter;
    const matchSearch = t.text.toLowerCase().includes(q);
    return matchStatus && matchPrio && matchSearch;
  });

  // Sort
  const prioRank = {high:0, medium:1, low:2};
  view.sort((a,b)=>{
    switch (sortBy.value){
      case 'created_asc': return a.createdAt.localeCompare(b.createdAt);
      case 'created_desc': return b.createdAt.localeCompare(a.createdAt);
      case 'due_asc': return (a.dueDate||'9999').localeCompare(b.dueDate||'9999');
      case 'due_desc': return (b.dueDate||'0000').localeCompare(a.dueDate||'0000');
      case 'priority': return prioRank[a.priority]-prioRank[b.priority];
      case 'status': return (a.completed===b.completed)?0:(a.completed?1:-1);
      default: return 0;
    }
  });

  // Clear lists
  taskListPending.innerHTML = '';
  taskListDone.innerHTML = '';

  // Render items
  view.forEach(t => {
    const li = document.createElement('li');
    if (t.completed) li.classList.add('completed');

    const left = document.createElement('div');
    left.className = 'title-wrap';

    const textSpan = document.createElement('span');
    textSpan.className = 'task-text';
    textSpan.textContent = t.text;
    textSpan.title = "Toggle complete";
    textSpan.onclick = ()=>toggleComplete(t.id);

    const badge = document.createElement('span');
    badge.className = `badge ${t.priority}`;
    badge.textContent = t.priority.toUpperCase();

    left.appendChild(textSpan);
    left.appendChild(badge);

    const meta = document.createElement('div');
    meta.className = 'meta';
    const dueStr = t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-GB',{day:'2-digit',month:'short'}) : '—';
    const cd = countdownText(t.dueDate, t.completed);
    meta.innerHTML = `<span>Due: ${dueStr}</span><span class="countdown">${cd}</span>`;

    const btns = document.createElement('div');
    btns.className = 'btns';
    btns.innerHTML = `
      <button title="Edit" aria-label="edit">✏️</button>
      <button title="Delete" aria-label="delete">🗑️</button>
    `;
    btns.children[0].onclick = ()=>editTask(t.id);
    btns.children[1].onclick = ()=>deleteTaskAnimated(t.id, li);

    const top = document.createElement('div');
    top.className = 'top-row';
    top.appendChild(left);
    top.appendChild(meta);
    top.appendChild(btns);

    const created = document.createElement('div');
    created.className = 'date';
    created.textContent = `Created: ${formatDateTime(t.createdAt)}`;

    li.appendChild(top);
    li.appendChild(created);

    if (t.completed) taskListDone.appendChild(li);
    else taskListPending.appendChild(li);
  });

  // Counts & progress
  totalTasks.textContent = tasks.length;
  completedTasks.textContent = tasks.filter(t=>t.completed).length;
  const pct = tasks.length ? Math.round(100* tasks.filter(t=>t.completed).length / tasks.length) : 0;
  progressBar.style.width = pct + '%';

  refreshChart();
}
function formatDateTime(iso){
  const d = new Date(iso);
  return d.toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
}
function countdownText(dueISO, completed){
  if (!dueISO) return 'No due';
  const now = new Date();
  const due = new Date(dueISO);
  const diff = due - now;
  if (completed) return 'Done';
  const days = Math.floor(diff/ (1000*60*60*24));
  const hours = Math.floor((diff%(1000*60*60*24))/(1000*60*60));
  if (diff < 0) return '⏰ Overdue!';
  if (days>0) return `${days}d ${hours}h left`;
  return `${hours}h left`;
}

// Add
addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keypress', e => { if (e.key==='Enter') addTask(); });

function addTask(){
  const text = taskInput.value.trim();
  if(!text) return;
  const prio = prioritySel.value;
  const due = dueDateInput.value || null;
  const id = cryptoRandom();
  const createdAt = new Date().toISOString();
  tasks.push({ id, text, completed:false, priority:prio, createdAt, dueDate:due, completedAt:null });
  save(); clearInputs();
}

// Toggle complete
function toggleComplete(id){
  const t = tasks.find(x=>x.id===id);
  if (!t) return;
  t.completed = !t.completed;
  t.completedAt = t.completed ? new Date().toISOString() : null;
  save();
}

// Edit
function editTask(id){
  const t = tasks.find(x=>x.id===id);
  if(!t) return;
  const newText = prompt('Edit task text:', t.text);
  if (newText===null) return;
  const newPrio = prompt('Priority (high/medium/low):', t.priority) || t.priority;
  const newDue = prompt('Due date (YYYY-MM-DD) or blank:', t.dueDate||'') || '';
  t.text = newText.trim() || t.text;
  if (['high','medium','low'].includes(newPrio.toLowerCase())) t.priority = newPrio.toLowerCase();
  t.dueDate = newDue.trim() || null;
  save();
}

// Delete with animation
function deleteTaskAnimated(id, liEl){
  liEl.style.transform = 'translateX(12px)';
  liEl.style.opacity = '.0';
  setTimeout(()=>{
    tasks = tasks.filter(t=>t.id!==id);
    save();
  }, 180);
}

// Filters & sort & search
[statusFilter, prioFilter, sortBy].forEach(el=> el.addEventListener('change', render));
searchInput.addEventListener('input', render);

// Clear done
document.getElementById('clearDone').addEventListener('click', ()=>{
  tasks = tasks.filter(t=>!t.completed);
  save();
});

// Export
document.getElementById('exportTxt').addEventListener('click', ()=>{
  const lines = tasks.map(t=>{
    return `[${t.completed?'✔':' '}] ${t.text} | priority:${t.priority} | created:${formatDateTime(t.createdAt)} | due:${t.dueDate||'-'}`;
  }).join('\n');
  downloadFile('todo_export.txt', lines, 'text/plain');
});
document.getElementById('exportJson').addEventListener('click', ()=>{
  downloadFile('todo_export.json', JSON.stringify(tasks,null,2), 'application/json');
});

function downloadFile(filename, content, type){
  const blob = new Blob([content], {type});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(a.href), 1000);
}

// Theme toggle
toggleTheme.addEventListener('click', ()=>{
  darkMode = !darkMode;
  localStorage.setItem('darkMode', darkMode);
  document.body.classList.toggle('dark', darkMode);
  toggleTheme.textContent = darkMode ? '☀️' : '🌙';
});

// Helpers
function cryptoRandom(){
  // fallback if crypto not available
  try { return crypto.randomUUID(); } catch { return 'id-'+Math.random().toString(36).slice(2); }
}
function clearInputs(){
  taskInput.value = '';
  prioritySel.value = 'medium';
  dueDateInput.value = '';
}
function save(){
  localStorage.setItem('tasks_pro', JSON.stringify(tasks));
  render();
}

// Initial render
render();

// Live countdown refresh every minute
setInterval(render, 60*1000);
