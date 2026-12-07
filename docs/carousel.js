const rail = document.querySelector('#rail');
const slides = [...rail.children];
const previous = document.querySelector('#prev');
const next = document.querySelector('#next');
const position = document.querySelector('#position');
const current = () => Math.round(rail.scrollLeft / rail.clientWidth);
function show(index) {
  rail.scrollTo({left: Math.min(slides.length-1, Math.max(0,index)) * rail.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
}
function update() {
  const i = current();
  previous.disabled = i === 0;
  next.disabled = i === slides.length-1;
  position.textContent = (i+1) + ' из ' + slides.length;
}
previous.onclick = () => show(current()-1);
next.onclick = () => show(current()+1);
rail.addEventListener('scroll', update, {passive:true});
rail.addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    show(current() + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
update();
