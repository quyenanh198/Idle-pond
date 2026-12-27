// Stands in for the Chat Worker: the cookie lb_session=<id> is user <id>; "down" makes Chat fail.
export default {
  fetch(request) {
    const id = /lb_session=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1];
    if (id === 'down') return new Response('', { status: 500 });
    return id ? Response.json({ id, username: id, display_name: `Bạn ${id}` }) : new Response('', { status: 401 });
  },
};
