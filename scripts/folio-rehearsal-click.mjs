/** The selector is one of the rehearsal's fixed browser expressions.
 * Wait for the page to load and for the target to settle, take coordinates after
 * two frames, and give up after a bounded time. Never click an obscured or detached
 * target, and never silently issue a second click. */
export function clickPointExpression(selector, settleMs = 3000) {
  return `(async()=> {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    // Text can be readable before the stylesheets apply. A point measured then is
    // hundreds of pixels off once they do, so wait for the page to finish loading.
    const loadDeadline = Date.now() + 10000;
    while (document.readyState !== "complete") {
      if (Date.now() >= loadDeadline) return {ok:false, reason:"page still loading"};
      await sleep(20);
    }
    const measure = async () => {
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
    };
    // Only looks again; nothing is clicked here. A menu can still be opening.
    const deadline = Date.now() + ${settleMs};
    let point = await measure();
    while (!point.ok && Date.now() < deadline) {
      await sleep(50);
      point = await measure();
    }
    return point;
  })()`;
}

export function requireClickPoint(point, selector) {
  if (point?.ok !== true || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw Error("Rehearsal click target not ready: " + selector + " " + JSON.stringify(point));
  }
  return [point.x, point.y];
}
