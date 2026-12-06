// The top bar: logo, menu links (they depend on the role), dark mode, and log in / log out
export function Header({ user, theme, setTheme, onLogout }) {
  return (
    <>
      {/* Lets keyboard users jump over the menu straight to the page content */}
      <button className="skip" onClick={() => document.querySelector('main').focus()}>Skip to content</button>
      <header>
        <a className="logo" href="#/"><span className="logo-mark">+</span> CareSlot</a>
        <a href="#/">Home</a>
        <a href="#/doctors">Our doctors</a>
        {/* Links that need a login, and only for the right role */}
        {user && user.role !== 'admin' && <a href="#/appointments">Appointments</a>}
        {user?.role === 'doctor' && <a href="#/slots">My times</a>}
        {user?.role === 'admin' && <a href="#/admin">Dashboard</a>}
        {user && <a href="#/notifications">Notifications</a>}
        <button className="ghost" aria-label="Toggle dark mode"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>◐</button>
        {user ? <button className="ghost" onClick={onLogout}>Log out</button> : <a href="#/login">Log in</a>}
      </header>
    </>
  );
}
