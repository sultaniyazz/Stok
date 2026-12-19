// Placeholder shown while the shop screens load, so the first thing a visitor sees is the
// page outline rather than a blank screen. Sent with the first response, before any script runs.
const Bar = ({ w, h = 12 }: { w: number | string; h?: number }) => (
  <span className="sk" style={{ width: w, height: h }} />
);
export function ShopSkeleton() {
  return (
    <div className="shop-shell" aria-busy="true" aria-label="Yuklanmoqda">
      <aside className="sidebar">
        <span className="brand-link">
          <span className="brand">
            <img className="brand-symbol" src="/favicon.svg" alt="" />
            <span>
              DO‘KON <b>B2</b>
              <small>OMBOR VA SOTUV</small>
            </span>
          </span>
        </span>
        <div className="workspace">
          <Bar w={30} h={32} />
          <div>
            <Bar w="70%" />
          </div>
        </div>
        <p className="nav-caption">BOSHQARUV</p>
        {[92, 64, 78, 58].map((w) => (
          <div key={w} className="nav-link">
            <Bar w={19} h={19} />
            <Bar w={w} />
          </div>
        ))}
      </aside>
      <div className="main-area">
        <header className="topbar">
          <Bar w={150} />
          <Bar w={33} h={33} />
        </header>
        <main className="content">
          <div className="page-heading">
            <div className="sk-stack">
              <Bar w={130} h={9} />
              <Bar w={300} h={30} />
              <Bar w={250} />
            </div>
          </div>
          <div className="stats-grid">
            {[1, 2, 3, 4].map((i) => (
              <article key={i} className="stat-card sk-stack">
                <Bar w="60%" h={10} />
                <Bar w="80%" h={24} />
                <Bar w="45%" h={10} />
              </article>
            ))}
          </div>
          <section className="panel sk-panel">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="sk-row">
                <Bar w="34%" />
                <Bar w="18%" />
                <Bar w="14%" />
              </div>
            ))}
          </section>
        </main>
      </div>
    </div>
  );
}
