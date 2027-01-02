document.querySelector("#language")?.addEventListener("change", (e) => {
  location.href = e.target.value + location.hash;
});

const catalogSearch = document.querySelector("#catalog-search");
function filterCatalog() {
  const query = catalogSearch.value.normalize("NFC").trim().toLocaleLowerCase();
  const cards = [...document.querySelectorAll("#catalog-grid .card")];
  for (const card of cards) card.hidden = !card.textContent.normalize("NFC").toLocaleLowerCase().includes(query);
  const visible = cards.filter(card => !card.hidden).length;
  document.querySelector("#catalog-count").textContent = `${visible} / ${cards.length}`;
  const empty = document.querySelector("#catalog-empty");
  if (empty) empty.hidden = visible !== 0;
}
catalogSearch?.addEventListener("input", filterCatalog);
if (catalogSearch) {
  const initial = new URLSearchParams(location.search).get("q");
  if (initial) { catalogSearch.value = initial; filterCatalog(); }
}
