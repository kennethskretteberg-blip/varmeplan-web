(async () => {
  try { await _loadProducts(); } catch (e) {}
  return [38, 30, 151].map(n => { const p = HEATING_PRODUCTS.find(q => q.id === n); return [p.id, p.name, p.category_id, p.product_family, p.watt_per_m, p.cable_length_m, p.total_effect_w, p.min_spacing_mm, p.max_spacing_mm, p.recommended_spacing_mm, p.min_bend_radius_mm, p.min_wall_margin_mm].join(" | "); }).join("\n");
})()
