const W=1050,H=510;
const palette={stand:'#d2e6e8',selected:'#77f5d3',closed:'#f1a278',tug:'#f6ce76'};
const stand=(gate)=>{
  const index=Number(gate.slice(1))-1;
  return gate.startsWith('R') ? [866+index*97,403,Math.PI] :
    [105+(index%6)*158,index<6?147:330,index<6?0:Math.PI];
};

export function apron(canvas,scenario,onSelect) {
  const { gates, incidentAt, closure }=scenario;
  const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
  const backdrop=document.createElement('canvas');
  backdrop.width=W*2;
  backdrop.height=H*2;
  const bg=backdrop.getContext('2d');
  bg.scale(2,2);
  function rect(context,x,y,w,h,color) {context.fillStyle=color;context.fillRect(x,y,w,h);}
  function line(context,xy,color,width=1,dash=[]) {
    context.strokeStyle=color;context.lineWidth=width;context.setLineDash(dash);
    context.beginPath();xy.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.stroke();context.setLineDash([]);
  }
  function label(context,value,x,y,color='#a3b7bf',size=11) {
    context.font=size+'px monospace';context.fillStyle=color;context.fillText(value,x,y);
  }
  rect(bg,0,0,W,H,'#15262c');
  for(let x=0;x<W;x+=36) line(bg,[[x,0],[x,H]],'#1e333b');
  for(let y=0;y<H;y+=36) line(bg,[[0,y],[W,y]],'#1e333b');
  for(const y of [71,433]) {
    rect(bg,0,y-17,W,34,'#293438');
    line(bg,[[0,y],[W,y]],'#a17f45',1,[16,8]);
    line(bg,[[0,y-17],[W,y-17]],'#536568');
    line(bg,[[0,y+17],[W,y+17]],'#536568');
  }
  rect(bg,43,198,905,78,'#263b48');
  rect(bg,55,209,881,55,'#385467');
  rect(bg,55,211,881,4,'#6a8894');
  for(let x=78;x<925;x+=37)rect(bg,x,222,24,30,'#4a697a');
  label(bg,'TERMINAL A',57,194,'#9ab3bd',13);
  label(bg,'TAXILANE N',824,57,'#ab986b');
  label(bg,'TAXILANE S',55,463,'#ab986b');
  label(bg,'REMOTE STANDS',850,486);
  for(const gate of gates) {
    const [x,y,angle]=stand(gate), sign=angle?1:-1;
    line(bg,[[x,y],[x,y+sign*55]],'#bbaa66',1,[6,5]);
    line(bg,[[x-36,y+sign*24],[x-36,y-sign*31],[x+36,y-sign*31],[x+36,y+sign*24]],'#577078',1);
    if(gate.startsWith('A')) {
      rect(bg,x-8,angle?276:174,16,24,'#637d84');
      line(bg,[[x-6,angle?278:177],[x+6,angle?278:177]],'#a0b5ba',2);
    }
    label(bg,gate,x-16,y+(angle?-35:35),'#d0e0e3',13);
  }
  let report, last=0, selected, hits=[], scale=1, xOffset=0,yOffset=0;
  const hull=new Path2D();
  const outline=[[0,20],[4,14],[4,4],[22,-6],[22,-10],[5,-5],[4,-12],[10,-17],[10,-19],[0,-16],[-10,-19],[-10,-17],[-4,-12],[-5,-5],[-22,-10],[-22,-6],[-4,4],[-4,14]];
  outline.forEach(([x,y],i)=>i?hull.lineTo(x,y):hull.moveTo(x,y));
  hull.closePath();
  function jet(x,y,angle,fill,wide) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);if(wide)ctx.scale(1.17,1.17);
    ctx.translate(2,3);ctx.fillStyle='#0008';ctx.fill(hull);
    ctx.translate(-2,-3);ctx.fillStyle=fill;ctx.fill(hull);
    rect(ctx,-2,11,4,3,'#416a73');ctx.restore();
  }
  function resize() {
    const {width,height}=canvas.getBoundingClientRect();
    const pixel=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.max(1,Math.round(width*pixel));
    canvas.height=Math.max(1,Math.round(height*pixel));
    scale=Math.min(canvas.width/W,canvas.height/H);xOffset=(canvas.width-W*scale)/2;yOffset=(canvas.height-H*scale)/2;
    render();
  }
  function render(time=last) {
    last=time;
    ctx.setTransform(1,0,0,1,0,0);rect(ctx,0,0,canvas.width,canvas.height,'#101e25');
    ctx.setTransform(scale,0,0,scale,xOffset,yOffset);ctx.drawImage(backdrop,0,0,W,H);
    hits=[];
    if(!report)return;
    if(time>=incidentAt && time<closure.end) {
      const [x,y]=stand(closure.gate);rect(ctx,x-34,y-25,68,49,'#ee916737');
      for(let j=-28;j<30;j+=10)line(ctx,[[x+j,y+20],[x+j+8,y+10]],palette.closed,2);
      label(ctx,'CLOSED',x-24,y-28,palette.closed,11);
    }
    for(const flight of report.flights) {
      if(flight.placed===null||time<flight.placed-3||time>(flight.departed??Infinity)+4) continue;
      const [baseX,baseY,angle]=stand(flight.gate);
      const sign=angle?1:-1;
      const incoming=Math.max(0,flight.placed-time)/3;
      const leaving=flight.departed===null?0:Math.max(0,time-flight.departed)/4;
      const x=baseX-leaving*95, y=baseY+sign*(incoming*62+Math.min(1,leaving*2)*64);
      const active=flight.id===selected;
      if(active) {
        ctx.strokeStyle='#77f5d3';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,31,0,Math.PI*2);ctx.stroke();
      }
      jet(x,y,angle+leaving*Math.PI/2,active?palette.selected:palette.stand,flight.wide);
      label(ctx,flight.id,x+24,y+4,active?palette.selected:'#c9dadc',12);
      const push=flight.jobs.push;
      if(push&&time>=push.start-2&&time<=push.end+2) {
        const progress=Math.max(0,Math.min(1,(time-push.start+2)/7));
        const tugY=y+sign*(26+(1-progress)*35);
        rect(ctx,x-5,tugY-3,10,6,palette.tug);line(ctx,[[x,tugY],[x,y+sign*19]],palette.tug,1);
      }
      hits.push([x,y,flight.id]);
    }
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  canvas.addEventListener('click',event=>{
    const bounds=canvas.getBoundingClientRect(),px=canvas.width/bounds.width,py=canvas.height/bounds.height;
    const x=((event.clientX-bounds.left)*px-xOffset)/scale,y=((event.clientY-bounds.top)*py-yOffset)/scale;
    const hit=hits.find(([a,b])=>Math.hypot(a-x,b-y)<30);
    if(hit)onSelect(hit[2]);
  });
  return { draw(next,time,id) {report=next;selected=id;render(time);} };
}
