const paths={
  undo:'M9 4 4 9l5 5 M4 9h10a6 6 0 0 1 0 12h-3',redo:'M15 4l5 5-5 5m5-5H10a6 6 0 0 0 0 12h3',
  edit:'M14 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8 M18 2l4 4-11 11-5 1 1-5Z M16 4l4 4',
  layout:'M3 4h18v16H3zM3 9h18M10 9v11', shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  file:'M14 2H5v20h14V7ZM14 2v6h5M8 12h8m-8 4h6', list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  eye:'M2 12Q12-4 22 12 12 28 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  stars:'M9 4c0 6-2 8-7 8 5 0 7 2 7 9 0-7 2-9 7-9-5 0-7-2-7-8ZM18 2v6m-3-3h6m-2 10v5m-2.5-2.5h5',
  target:'M22 12a10 10 0 1 1-10-10M17 12a5 5 0 1 1-5-5M12 12l8-8M16 8V4l4-2v3h3l-3 3z',
  down:'M6 9l6 6 6-6', up:'M6 15l6-6 6 6',x:'M5 5l14 14M5 19 19 5',plus:'M12 4v16M4 12h16',minus:'M4 12h16',
  person:'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2M16 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  job:'M3 7h18v14H3zM8 7V3h8v4M3 13h18m-9-2v4',school:'M1 9l11-6 11 6-11 6ZM6 12v5q6 5 12 0v-5m4-3v8',
  upload:'M12 15V3M6 9l6-6 6 6M3 16v5h18v-5',download:'M12 3v12m-6-6 6 6 6-6M3 16v5h18v-5',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',check:'M4 12l5 5L20 6',send:'M4 12l8-8 8 8M12 4v16',
  refresh:'M3 11a9 9 0 1 1 2 7M3 4v7h7',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  copy:'M9 9h12v12H9zM6 15H3V3h12v3'
};
export function icon(name){
  const svg='<svg aria-hidden="true" viewBox="0 0 24 24" ';
  if(name==='linkedin')return svg+'fill="#0a66c2"><rect width="22" height="22" x="1" y="1" rx="3"/><path fill="white" d="M5 9h3v10H5zM5 6a1.6 1.6 0 1 0 3.2 0A1.6 1.6 0 1 0 5 6m5 3h3v1.5c1-2.5 6.5-3 6.5 2.3V19h-3v-5c0-3-3.5-3.1-3.5 0v5h-3z"/></svg>';
  if(name==='facebook')return svg+'fill="#1266df"><circle cx="12" cy="12" r="11"/><path fill="white" d="M10 23v-9H7v-3h3V8c0-4 3-5 7-4v3c-3-.3-3.5.3-3.5 2v2H17l-.6 3h-2.9v9z"/></svg>';
  return svg+'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
