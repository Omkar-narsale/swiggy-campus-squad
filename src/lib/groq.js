import { discoverRestaurants, getLocalCatalogSnapshot } from './swiggyMcp'

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODEL = 'llama-3.1-8b-instant'

const CRAVING_TAG_SYNONYMS = {
  chai: ['late-night', 'sweet'],
  coffee: ['late-night', 'sweet'],
  caffeine: ['late-night'],
  exam: ['late-night', 'filling'],
  'all-nighter': ['late-night', 'filling'],
  night: ['late-night'],
  protein: ['healthy', 'filling'],
  gym: ['healthy', 'filling'],
  salad: ['healthy'],
  fit: ['healthy'],
  dessert: ['sweet'],
  cake: ['sweet'],
  shake: ['sweet'],
  hot: ['spicy'],
  chilli: ['spicy'],
  masala: ['spicy'],
  heavy: ['filling'],
  dinner: ['filling'],
}

function normalizeText(value) {
  return String(value || '').trim().toLowerCase()
}

function matchesDietaryRestrictions(item, dietaryRestrictions = []) {
  const allergens = (item.allergens || []).map((a) => a.toLowerCase())
  const restrictions = dietaryRestrictions.map((r) => r.toLowerCase())

  for (const r of restrictions) {
    if (r.includes('dairy') && allergens.includes('dairy')) return false
    if (r.includes('nut') && allergens.includes('nuts')) return false
    if (r.includes('egg') && (allergens.includes('egg') || item.name.toLowerCase().includes('egg'))) {
      return false
    }
    if (r.includes('gluten') && allergens.includes('gluten')) return false
    if (r.includes('low spice') && item.spiceLevel === 'high') return false
    if (r.includes('high protein') && (item.proteinGrams || 0) < 12) return false
  }
  return true
}

function matchesVegPreference(item, vegPreference) {
  if (vegPreference === 'veg') return item.isVeg === true
  return true
}

export function filterCatalogForBasket({
  catalog,
  budget,
  vegPreference = 'all',
  cuisinePreference = 'all',
  dietaryRestrictions = [],
}) {
  return catalog
    .filter(
      (rest) =>
        cuisinePreference === 'all' ||
        normalizeText(rest.category) === normalizeText(cuisinePreference) ||
        normalizeText(rest.cuisine).includes(normalizeText(cuisinePreference))
    )
    .map((rest) => {
      const items = (rest.items || []).filter(
        (item) =>
          matchesVegPreference(item, vegPreference) &&
          matchesDietaryRestrictions(item, dietaryRestrictions) &&
          item.price <= budget
      )
      return {
        id: rest.id,
        name: rest.name,
        cuisine: rest.cuisine,
        category: rest.category,
        items,
      }
    })
    .filter((rest) => rest.items.length > 0)
}

function extractCravingKeywords(text) {
  const words = normalizeText(text)
    .split(/[^a-z0-9-]+/)
    .filter((w) => w.length >= 3)
  const inferredTags = new Set()
  for (const word of words) {
    for (const [key, tags] of Object.entries(CRAVING_TAG_SYNONYMS)) {
      if (word.includes(key)) {
        tags.forEach((t) => inferredTags.add(t))
      }
    }
  }
  return { words, inferredTags: Array.from(inferredTags) }
}

function validateBaskets(
  rawCombos,
  {
    catalog,
    budget,
    studentCount,
    vegPreference,
    dietaryRestrictions,
    isDemoCatalog,
  }
) {
  if (!Array.isArray(rawCombos)) return []

  const valid = []
  const seenRestaurants = new Set()
  const isGroup = studentCount > 1

  for (const combo of rawCombos) {
    const rest = catalog.find(
      (r) => normalizeText(r.name) === normalizeText(combo?.restaurant)
    )
    if (!rest) continue

    const matchedItems = []
    for (const rawItem of combo?.items || []) {
      const itemName = typeof rawItem === 'string' ? rawItem : rawItem?.name
      const qty = Math.max(1, Math.min(6, Number(rawItem?.qty) || 1))
      const menuMatch = (rest.items || []).find(
        (m) =>
          normalizeText(m.name) === normalizeText(itemName) &&
          matchesVegPreference(m, vegPreference) &&
          matchesDietaryRestrictions(m, dietaryRestrictions)
      )
      if (menuMatch) {
        const copies = isGroup ? qty : 1
        for (let q = 0; q < copies; q++) {
          matchedItems.push({
            id: menuMatch.id,
            name: menuMatch.name,
            price: menuMatch.price,
            isVeg: menuMatch.isVeg,
            tags: menuMatch.tags,
            proteinGrams: menuMatch.proteinGrams,
          })
        }
      }
    }

    if (matchedItems.length === 0) continue

    const total = matchedItems.reduce((sum, item) => sum + item.price, 0)
    if (total <= 0 || total > budget) continue

    if (seenRestaurants.has(rest.id)) continue
    seenRestaurants.add(rest.id)

    valid.push({
      id: `${rest.id}-${valid.length + 1}`,
      restaurantId: rest.id,
      restaurant: rest.name,
      category: rest.category,
      items: matchedItems,
      total,
      isSquadFeast: isGroup,
      squadSize: studentCount,
      perPerson: Math.round((total / Math.max(1, studentCount)) * 100) / 100,
      isDemoCatalog,
      reason:
        typeof combo?.reason === 'string' && combo.reason.trim()
          ? combo.reason.trim()
          : `Curated ${rest.name} basket for ${studentCount} ${
              studentCount === 1 ? 'student' : 'students'
            } within ₹${budget}.`,
    })

    if (valid.length === 3) break
  }

  return valid
}

/**
 * Deterministic rule-based AI Budget Basket fallback.
 */
export function recommendBasketLocally({
  catalog = getLocalCatalogSnapshot().restaurants,
  budget = 250,
  studentCount = 1,
  vegPreference = 'all',
  cuisinePreference = 'all',
  foodPreferences = [],
  dietaryRestrictions = [],
  cravingPrompt = '',
  isDemoCatalog = true,
}) {
  const normalizedMoods = foodPreferences.map((m) => m.toLowerCase())
  const { words: cravingWords, inferredTags } =
    extractCravingKeywords(cravingPrompt)
  const targetTags = Array.from(new Set([...normalizedMoods, ...inferredTags]))

  const filteredMenus = filterCatalogForBasket({
    catalog,
    budget,
    vegPreference,
    cuisinePreference,
    dietaryRestrictions,
  })

  const isGroup = studentCount > 1
  const maxItems = isGroup ? Math.min(10, studentCount + 2) : 3

  const candidates = filteredMenus.map((rest) => {
    const scoredItems = rest.items.map((item) => {
      const moodMatches = (item.tags || []).filter((tag) =>
        targetTags.includes(tag.toLowerCase())
      )
      const haystack = `${item.name} ${item.description} ${rest.cuisine}`.toLowerCase()
      const textHits = cravingWords.filter((w) => haystack.includes(w)).length
      const nonVegBoost =
        vegPreference === 'non-veg' && !item.isVeg ? 12 : 0

      const score =
        moodMatches.length * 10 +
        textHits * 14 +
        nonVegBoost +
        ((item.tags || []).includes('filling') ? 2 : 0) +
        item.price / 100
      return { ...item, moodMatches, textHits, score }
    })

    scoredItems.sort((a, b) => b.score - a.score)

    const picked = []
    let currentTotal = 0

    for (const item of scoredItems) {
      if (picked.length >= maxItems) break
      if (currentTotal + item.price <= budget) {
        picked.push(item)
        currentTotal += item.price
      }
    }

    if (isGroup && picked.length < studentCount && scoredItems.length > 0) {
      for (const item of scoredItems) {
        if (picked.length >= studentCount) break
        if (currentTotal + item.price <= budget) {
          picked.push(item)
          currentTotal += item.price
        }
      }
    }

    if (picked.length === 0) return null

    const comboScore =
      picked.reduce((sum, item) => sum + item.score, 0) +
      (currentTotal / Math.max(1, budget)) * (isGroup ? 10 : 5)

    const matchedMoodLabels = Array.from(
      new Set(picked.flatMap((i) => i.moodMatches))
    )
    const perPerson =
      Math.round((currentTotal / Math.max(1, studentCount)) * 100) / 100

    const restrictionNote =
      dietaryRestrictions.length > 0
        ? ` Respects ${dietaryRestrictions.join(', ')}.`
        : ''

    const reason = isGroup
      ? `Balanced ${picked.length}-item basket for ${studentCount} students (~₹${perPerson}/person) matching ${
          matchedMoodLabels.length > 0
            ? matchedMoodLabels.join(' & ')
            : rest.category
        }.${restrictionNote}`
      : `${
          matchedMoodLabels.length > 0
            ? `Matches your ${matchedMoodLabels.join(' & ')} preference`
            : `Top ${rest.category} pick`
        } at ₹${currentTotal} (₹${budget - currentTotal} under budget).${restrictionNote}`

    return {
      id: `${rest.id}-basket`,
      restaurantId: rest.id,
      restaurant: rest.name,
      category: rest.category,
      items: picked.map((i) => ({
        id: i.id,
        name: i.name,
        price: i.price,
        isVeg: i.isVeg,
        tags: i.tags,
        proteinGrams: i.proteinGrams,
      })),
      total: currentTotal,
      isSquadFeast: isGroup,
      squadSize: studentCount,
      perPerson,
      isDemoCatalog,
      reason,
      _score: comboScore,
    }
  })

  return candidates
    .filter(Boolean)
    .sort((a, b) => b._score - a._score)
    .slice(0, 3)
    .map(({ _score, ...rest }) => rest)
}

export async function getBudgetBasket({
  budget,
  studentCount = 1,
  vegPreference = 'all',
  cuisinePreference = 'all',
  foodPreferences = [],
  dietaryRestrictions = [],
  cravingPrompt = '',
  campusName = '',
}) {
  const catalogResp = await discoverRestaurants({ campusName })
  const catalog = catalogResp.restaurants
  const isDemoCatalog = !catalogResp.isLiveMcp

  const filteredMenus = filterCatalogForBasket({
    catalog,
    budget,
    vegPreference,
    cuisinePreference,
    dietaryRestrictions,
  })

  if (filteredMenus.length === 0) {
    return {
      baskets: [],
      source: 'local',
      isDemoCatalog,
      catalogLabel: catalogResp.label,
      note: 'No menu items match this budget, cuisine, and dietary filter. Try loosening a filter or increasing budget.',
    }
  }

  const apiKey = import.meta.env.VITE_GROQ_API_KEY?.trim()

  if (!apiKey) {
    return {
      baskets: recommendBasketLocally({
        catalog,
        budget,
        studentCount,
        vegPreference,
        cuisinePreference,
        foodPreferences,
        dietaryRestrictions,
        cravingPrompt,
        isDemoCatalog,
      }),
      source: 'local',
      isDemoCatalog,
      catalogLabel: catalogResp.label,
      note: 'Rule-based fallback active (no VITE_GROQ_API_KEY configured).',
    }
  }

  const compactMenu = filteredMenus.map((r) => ({
    restaurant: r.name,
    category: r.category,
    items: r.items.map((i) => ({
      name: i.name,
      price: i.price,
      veg: i.isVeg,
      tags: i.tags,
      proteinGrams: i.proteinGrams,
    })),
  }))

  const isGroup = studentCount > 1
  const systemPrompt = `You are a practical Indian campus food planner. Given filtered restaurant menus, recommend EXACTLY 3 single-restaurant baskets for ${studentCount} ${
    isGroup ? 'students (include enough items/qty for the group)' : 'student (1 to 3 items)'
  } where each basket total is strictly <= ₹${budget}. Reply ONLY with valid JSON matching: {"combos":[{"restaurant":"string","items":[{"name":"string","price":number,"qty":1}],"total":number,"reason":"one clear sentence mentioning cost per person and preferences"}]}. Use exact restaurant and item names from the provided menu.`

  const userPrompt = `Total Budget: ₹${budget}
Students: ${studentCount}
Dietary Preference: ${vegPreference}
Cuisine Preference: ${cuisinePreference}
Food Preferences: ${foodPreferences.join(', ') || 'Any'}
Dietary Restrictions: ${dietaryRestrictions.join(', ') || 'None'}
Extra Note: ${cravingPrompt.trim() || 'None'}

Filtered Menu Catalog (${catalogResp.label}):
${JSON.stringify(compactMenu)}`

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.35,
        max_tokens: 950,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    })

    if (!response.ok) {
      throw new Error(`Groq API error ${response.status}`)
    }

    const data = await response.json()
    const content = data?.choices?.[0]?.message?.content || ''
    const cleaned = content
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim()

    const parsed = JSON.parse(cleaned)
    const validated = validateBaskets(parsed?.combos, {
      catalog,
      budget,
      studentCount,
      vegPreference,
      dietaryRestrictions,
      isDemoCatalog,
    })

    if (validated.length > 0) {
      if (validated.length < 3) {
        const localFallback = recommendBasketLocally({
          catalog,
          budget,
          studentCount,
          vegPreference,
          cuisinePreference,
          foodPreferences,
          dietaryRestrictions,
          cravingPrompt,
          isDemoCatalog,
        })
        for (const fb of localFallback) {
          if (
            validated.length < 3 &&
            !validated.some((v) => v.restaurantId === fb.restaurantId)
          ) {
            validated.push(fb)
          }
        }
      }

      return {
        baskets: validated,
        source: 'groq',
        isDemoCatalog,
        catalogLabel: catalogResp.label,
        note: 'Generated by Groq (Llama 3.1 8B Instant)',
      }
    }

    throw new Error('No valid baskets returned by Groq')
  } catch (err) {
    console.warn('Groq AI Budget Basket fallback triggered:', err)
    return {
      baskets: recommendBasketLocally({
        catalog,
        budget,
        studentCount,
        vegPreference,
        cuisinePreference,
        foodPreferences,
        dietaryRestrictions,
        cravingPrompt,
        isDemoCatalog,
      }),
      source: 'local',
      isDemoCatalog,
      catalogLabel: catalogResp.label,
      note: 'Groq unavailable — switched seamlessly to local fallback.',
    }
  }
}
