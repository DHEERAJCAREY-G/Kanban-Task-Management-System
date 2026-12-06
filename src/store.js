import {configureStore,createSlice} from '@reduxjs/toolkit';
const slice=createSlice({name:'app',initialState:{user:null,tasks:[]},reducers:{setUser:(s,a)=>{s.user=a.payload;if(!a.payload)s.tasks=[]},setTasks:(s,a)=>{s.tasks=a.payload},upsert:(s,a)=>{const i=s.tasks.findIndex(t=>t.id===a.payload.id);if(i<0)s.tasks.push(a.payload);else s.tasks[i]={...s.tasks[i],...a.payload}},remove:(s,a)=>{s.tasks=s.tasks.filter(t=>t.id!==a.payload)}}});
export const {setUser,setTasks,upsert,remove}=slice.actions;export const store=configureStore({reducer:slice.reducer});
