// Dipasang sebelum React agar tidak ada kedipan tema salah saat halaman dimuat.
// File terpisah (bukan inline) karena CSP Helmet memblokir script inline.
;(function () {
  try {
    var t = localStorage.getItem('ovc_theme')
    if (t !== 'light' && t !== 'dark') {
      t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    document.documentElement.setAttribute('data-theme', t)
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light')
  }
})()
