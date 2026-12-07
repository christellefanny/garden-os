// Exercise the visible navigation, including the Calendar group entry point.
export async function navigateGarden(page, label) {
  const sidebar = page.getByRole('navigation', { name: 'Garden Atelier navigation' });
  if (label === 'Tasks' || label === 'Garden Journal') {
    const sections = page.getByRole('navigation', { name: 'Calendar sections' });
    if (!(await sections.isVisible())) await sidebar.getByRole('button', { name: 'Calendar', exact: true }).click();
    await sections.getByRole('button', { name: label, exact: true }).click();
  } else {
    const name = label === 'Growing Calendar' ? 'Calendar' : label;
    let control = sidebar.getByRole('button', { name, exact: true });
    const more = sidebar.getByRole('button', { name: 'More', exact: true });
    if (!(await control.isVisible()) && await more.isVisible()) {
      if (name === 'Plant Vault') control = sidebar.getByRole('button', { name: 'Plants', exact: true });
      else if (await more.getAttribute('aria-expanded') === 'false') await more.click();
    }
    await control.click();
  }
}
