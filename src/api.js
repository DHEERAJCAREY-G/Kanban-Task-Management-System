import axios from 'axios';
export const mock=import.meta.env.VITE_MOCK!=='false';
const http=axios.create({baseURL:import.meta.env.VITE_API_URL||'http://localhost:8080/api',withCredentials:true});
let token=null;http.interceptors.request.use(c=>{if(token)c.headers.Authorization=`Bearer ${token}`;return c});
const read=()=>JSON.parse(localStorage.getItem('taskflow-demo-tasks')||'[]');const write=t=>localStorage.setItem('taskflow-demo-tasks',JSON.stringify(t));
export const api={async login(data){if(mock)return {name:data.email.split('@')[0],email:data.email};const r=(await http.post('/auth/login',data)).data;token=r.token||null;return r.user},async register(data){if(!mock)await http.post('/auth/register',data)},async logout(){try{if(!mock)await http.post('/auth/logout')}finally{token=null}},async tasks(){return mock?read():(await http.get('/tasks')).data},async save(t){if(!mock)return (await (t.id?http.patch(`/tasks/${t.id}`,t):http.post('/tasks',t))).data;const item={...t,id:t.id||crypto.randomUUID(),createdAt:t.createdAt||new Date().toISOString()};write([...read().filter(x=>x.id!==item.id),item]);return item},async remove(id){if(mock)write(read().filter(t=>t.id!==id));else await http.delete(`/tasks/${id}`)}};
export const socketToken=()=>token;
