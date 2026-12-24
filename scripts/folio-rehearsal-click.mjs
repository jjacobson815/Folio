/** The selector is one of the rehearsal's fixed browser expressions.
 * Wait for two frames before taking coordinates. Never click an obscured
 * or detached target, and never silently issue a second click. */
export function clickPointExpression(selector) {
  return `(async()=> {
    const e = ${selector};
    if (!e) return {ok:false, reason:"missing target"};
    e.scrollIntoView({block:"center", behavior:"instant"});
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (!e.isConnected) return {ok:false, reason:"detached target"};
    const r=e.getBoundingClientRect();
    const x=r.x+r.width/2, y=r.y+r.height/2;
    const hit = document.elementFromPoint(x,y);
    if (r.width<=0 || r.height<=0 || !hit || !e.contains(hit)) {
      return {ok:false, reason:"target is not under click point", x,y, hit:hit ? hit.tagName + (hit.id ? "#"+hit.id : "") : null};
    }
    return {ok:true, x,y};
  })()`;
}

export function requireClickPoint(point, selector) {
  if (point?.ok !== true || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw Error("Rehearsal click target not ready: " + selector + " " + JSON.stringify(point));
  }
  return [point.x, point.y];
}
