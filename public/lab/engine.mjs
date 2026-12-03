export const types = {
  client: ['Client','◈','#38bdf8','Sends HTTP requests and receives responses. A client-side timeout never tells you whether the server committed or not.'],
  lb: ['Load Balancer','⇄','#60a5fa','Distributes requests across healthy APIs using Round Robin. Taking a node offline simulates removing an unhealthy backend.'],
  api: ['Order API','⟐','#22d3ee','Handles HTTP traffic, reads cache, and queries the database. For POST requests, reusing an Idempotency-Key returns the existing order.'],
  cache: ['Cache','ϟ','#fbbf24','Cache-Aside reads. A Cache MISS falls back to the database, then the API fills the cache with a 30-second TTL.'],
  db: ['Database','▤','#a78bfa','Stores products and orders. Models orders, idempotency keys, and outbox rows committing atomically in one transaction.'],
  queue: ['Message Queue','▱','#fb923c','Receives OrderCreated events for async processing. When offline, events remain safely buffered in the DB outbox.'],
  worker: ['Email Worker','✦','#34d399','Consumes events to send order confirmation emails. The HTTP response has already returned before the worker runs.']
};

export function createLab() {
  const layout = [['client',105,320],['lb',280,320],['api',460,220],['api',460,400],
    ['cache',650,125],['db',670,305],['queue',665,485],['worker',850,485]];
  const nodes = layout.map(([type,x,y],index)=>({id:index+1,type,x,y,up:true}));
  return {nodes, edges:[[1,2],[2,3],[2,4],[3,5],[4,5],[3,6],[4,6],[6,7],[7,8]], next:9,
    caches:new Map(), orders:new Map(), orderCount:0, outbox:[], rr:new Map(), clock:0};
}

export function* simulate(lab, scenario, key) {
  const node = id => lab.nodes.find(n=>n.id===id);
  const targets = (from,type) => lab.edges.filter(([id])=>id===from.id)
    .map(([,id])=>node(id)).filter(n=>n?.type===type && n.up);
  const event = (from,to,message,ms=0,status='') => {
    lab.clock+=ms;
    return {from:from?.id,to:to?.id,message,ms,status,time:lab.clock};
  };
  const client=lab.nodes.find(n=>n.type==='client' && n.up);
  if (!client) {
    yield event(null,null,'At least one online Client node is required.',0,'error');
    return;
  }
  const read=scenario==='read';
  for(let attempt=0;attempt<(scenario==='retry'?2:1);attempt++){
    const start=lab.clock;
    const lb=targets(client,'lb')[0];
    const first=lb || targets(client,'api')[0];
    if(!first){
      yield event(client,client,'503 · Client has no route to an online Load Balancer or API.',0,'error');
      return;
    }
    yield event(client,first,read?'GET /products/42':`POST /orders · Idempotency-Key: ${key}`,12);
    const apis=lb?targets(lb,'api'):[first];
    if(!apis.length){
      yield event(lb,client,'503 · Load Balancer has no healthy Order APIs.',5,'error');
      return;
    }
    const round=lab.rr.get(lb?.id)||0;
    const api=apis[round%apis.length];
    if(lb){
      lab.rr.set(lb.id,round+1);
      yield event(lb,api,`Round Robin selects Order API #${api.id}`,4);
    }
    const db=targets(api,'db')[0];
    const cache=targets(api,'cache')[0];
    const reply=function*(message,status='ok'){
      if(lb) yield event(api,lb,'API forwards response to Load Balancer.',4);
      yield event(lb||api,client,message,8,status);
    };
    if(read && cache){
      yield event(api,cache,'Lookup key product:42 in cache.',3);
      if((lab.caches.get(cache.id)||0)>lab.clock){
        yield event(cache,api,'Cache HIT · Valid within TTL.',3);
        yield* reply(`200 OK · Total latency ${lab.clock-start+(lb?12:8)} ms.`);
        return;
      }
      yield event(cache,api,'Cache MISS · Key absent or TTL expired.',3);
    }
    if(!db){
      yield* reply('503 · API has no route to an online Database.','error');
      return;
    }
    if(read){
      yield event(api,db,'SELECT product #42 from database.',18);
      yield event(db,api,'Return product payload.',10);
      if(cache){
        lab.caches.set(cache.id,lab.clock+30000);
        yield event(api,cache,'Populate cache · TTL 30s.',3);
      }
      yield* reply(`200 OK · Total latency ${lab.clock-start+(lb?12:8)} ms.`);
      return;
    }
    const orderKey=`${db.id}:${key}`;
    yield event(api,db,'Check Idempotency-Key in database.',8);
    let order=lab.orders.get(orderKey);
    const existing=Boolean(order);
    if(!existing){
      order=++lab.orderCount;
      lab.orders.set(orderKey,order);
      lab.outbox.push({db:db.id,order});
      yield event(db,api,`COMMIT order #${order} and Outbox event atomically.`,24);
    }else{
      yield event(db,api,`Idempotency key already exists · return order #${order}.`,5);
    }
    if(scenario==='retry' && attempt===0){
      yield event(client,client,'Timeout · Response lost after commit. Client retries with same key.',120,'warning');
      continue;
    }
    yield* reply(`${existing?'200 OK · Existing order':'201 Created · Order'} #${order} · ${lab.clock-start+(lb?12:8)} ms.`);
  }
  for(const message of [...lab.outbox]){
    const db=node(message.db);
    if(!message.queue && !db?.up) continue;
    const queue=message.queue ? node(message.queue) : targets(db,'queue')[0];
    if(message.queue && !queue?.up){
      yield event(null,null,'Queue offline · event waiting for delivery.',0,'warning');
      continue;
    }
    if(!queue){
      yield event(db,db,`Outbox retains event for order #${message.order} until Queue recovers.`,0,'warning');
      continue;
    }
    if(!message.queue){
      message.queue=queue.id;
      yield event(db,queue,`Outbox relay publishes OrderCreated #${message.order} to Queue.`,20);
    }
    const worker=targets(queue,'worker')[0];
    if(!worker){
      yield event(queue,queue,'Event queued · waiting for an online worker.',0,'warning');
      continue;
    }
    lab.outbox.splice(lab.outbox.indexOf(message),1);
    yield event(queue,worker,`Worker sends confirmation email for order #${message.order} and ACKs.`,45);
  }
}
