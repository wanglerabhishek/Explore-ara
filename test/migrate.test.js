const test=require('node:test');const assert=require('node:assert/strict');const {migrate}=require('../migrate');
test('migrations target configured DB, preserve data, and run once',async()=>{
 const versions=new Set(),queries=[];let role="enum('user','admin')",blocked=false;
 const conn={release(){},async query(sql,args){queries.push(sql);if(sql.includes('GET_LOCK'))return [[{acquired:1}]];if(sql==='SELECT version FROM explore_migrations')return [[...versions].map(version=>({version}))];if(sql.includes("LIKE 'role'"))return [[{Type:role}]];if(sql.includes("LIKE 'blocked'"))return [blocked?[{}]:[]];if(sql.includes('MODIFY role'))role="enum('user','admin','super_admin')";if(sql.includes('ADD COLUMN blocked'))blocked=true;return [[]];},async execute(sql,args){versions.add(args[0]);return [{affectedRows:1}];}};
 const db={getConnection:async()=>conn};await migrate(db);assert.equal(versions.size,2);assert.equal(blocked,true);assert.ok(role.includes('super_admin'));assert.equal(queries.some(q=>/^(USE |CREATE DATABASE|DROP |TRUNCATE )/i.test(q)),false);
 queries.length=0;await migrate(db);assert.equal(queries.some(q=>/ALTER TABLE|CREATE TABLE IF NOT EXISTS categories/.test(q)),false);
});
