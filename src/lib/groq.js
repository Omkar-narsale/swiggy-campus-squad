import restaurants from '../data/restaurants.json'

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODEL = 'llama-3.1-8b-instant'

/**
 * Filter restaurants and their items by veg-only preference and individual item price <= budget.
 */
export function filterMenusForBudget({ budget, vegOnly }) {
  return restaurants
    .map((rest) => {
      const items = rest.items.filter(
        (item) => (!vegOnly || item.isVeg) && item.price <= budget
      )
      return {
        id: rest.id,
        name: rest.name,
        cuisine: rest.cuisine,
        items,
      }
    })
    .filter((rest) => rest.items.length > 0)
}

function normalizeText(value) {
  return String(value || '').trim().toLowerCase()
}

/**
 * Validate and enrich combos returned by Groq against actual menu data.
 */
function validateCombos(rawCombos, { budget, vegOnly }) {
  if (!Array.isArray(rawCombos)) return []

  const valid = []
  const seenRestaurants = new Set()

  for (const combo of rawCombos) {
    const rest = restaurants.find(
      (r) => normalizeText(r.name) === normalizeText(combo?.restaurant)
    )
    if (!rest) continue

    const matchedItems = []
    for (const rawItem of combo?.items || []) {
      const itemName = typeof rawItem === 'string' ? rawItem : rawItem?.name
      const menuMatch = rest.items.find(
        (m) =>
          normalizeText(m.name) === normalizeText(itemName) &&
          (!vegOnly || m.isVeg)
      )
      if (menuMatch) {
        matchedItems.push({
          id: menuMatch.id,
          name: menuMatch.name,
          price: menuMatch.price,
          isVeg: menuMatch.isVeg,
          tags: menuMatch.tags,
        })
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
      items: matchedItems,
      total,
      reason:
        typeof combo?.reason === 'string' && combo.reason.trim()
          ? combo.reason.trim()
          : `Great ${rest.name} pick under ₹${budget}.`,
    })

    if (valid.length === 3) break
  }

  return valid
}

/**
 * Deterministic rule-based meal recommender fallback so the demo never breaks.
 */
export function recommendLocally({ budget, moods = [], vegOnly = false }) {
  const normalizedMoods = moods.map((m) => m.toLowerCase())
  const filteredMenus = filterMenusForBudget({ budget, vegOnly })

  const candidates = filteredMenus.map((rest) => {
    const scoredItems = rest.items.map((item) => {
      const moodMatches = item.tags.filter((tag) =>
        normalizedMoods.includes(tag.toLowerCase())
      )
      const score =
        moodMatches.length * 10 +
        (item.tags.includes('filling') ? 2 : 0) +
        item.price / 100
      return { ...item, moodMatches, score }
    })

    scoredItems.sort((a, b) => b.score - a.score)

    // Pick 1 to 3 items within budget, prioritizing highest mood-matching items
    const picked = []
    let currentTotal = 0

    for (const item of scoredItems) {
      if (picked.length >= 3) break
      if (currentTotal + item.price <= budget) {
        picked.push(item)
        currentTotal += item.price
      }
    }

    if (picked.length === 0) return null

    const comboScore =
      picked.reduce((sum, item) => sum + item.score, 0) +
      (currentTotal / budget) * 5

    const matchedMoodLabels = Array.from(
      new Set(picked.flatMap((i) => i.moodMatches))
    )
    const moodText =
      matchedMoodLabels.length > 0
        ? `Hits your ${matchedMoodLabels.join(' & ')} vibe`
        : 'Best value campus combo'

    const reason = `${moodText} for ₹${currentTotal} (${budget - currentTotal > 0 ? `₹${budget - currentTotal} under budget` : 'exact budget fit'}).`

    return {
      id: `${rest.id}-local`,
      restaurantId: rest.id,
      restaurant: rest.name,
      items: picked.map((i) => ({
        id: i.id,
        name: i.name,
        price: i.price,
        isVeg: i.isVeg,
        tags: i.tags,
      })),
      total: currentTotal,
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

/**
 * Fetch 3 budget-validated meal combos from Groq Llama 3.1 8B Instant,
 * falling back to the local rule-based recommender if no key is configured or on failure.
 */
export async function getBudgetCombos({ budget, moods, vegOnly }) {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY?.trim()
  const filteredMenus = filterMenusForBudget({ budget, vegOnly })

  if (filteredMenus.length === 0) {
    return {
      combos: [],
      source: 'local',
      note: 'No menu items match this budget and dietary filter. Try increasing the budget!',
    }
  }

  if (!apiKey) {
    return {
      combos: recommendLocally({ budget, moods, vegOnly }),
      source: 'local',
      note: 'Using smart local recommender (no VITE_GROQ_API_KEY set).',
    }
  }

  const compactMenu = filteredMenus.map((r) => ({
    restaurant: r.name,
    items: r.items.map((i) => ({
      name: i.name,
      price: i.price,
      veg: i.isVeg,
      tags: i.tags,
    })),
  }))

  const moodList = moods.length > 0 ? moods.join(', ') : 'Any mood'

  const systemPrompt =
    'You are a witty Indian college foodie assistant. Given filtered campus restaurant menus, recommend EXACTLY 3 single-restaurant meal combos (1 to 3 items per combo) where each combo total is strictly <= the user budget. Reply ONLY with valid JSON matching: {"combos":[{"restaurant":"string","items":[{"name":"string","price":number}],"total":number,"reason":"one short sentence"}]}. Use exact restaurant and item names from the provided menu.'

  const userPrompt = `Budget: ₹${budget}\nMoods: ${moodList}\nVeg only: ${vegOnly ? 'Yes' : 'No'}\n\nAvailable Menus:\n${JSON.stringify(compactMenu)}`

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.4,
        max_tokens: 700,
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
    const validated = validateCombos(parsed?.combos, { budget, vegOnly })

    if (validated.length > 0) {
      // Pad with local combos if Groq returned fewer than 3 valid combos
      if (validated.length < 3) {
        const localFallback = recommendLocally({ budget, moods, vegOnly })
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
        combos: validated,
        source: 'groq',
        note: 'Powered by Groq (Llama 3.1 8B Instant)',
      }
    }

    throw new Error('No valid combos within budget returned by Groq')
  } catch (err) {
    console.warn('Groq Budget AI fallback triggered:', err)
    return {
      combos: recommendLocally({ budget, moods, vegOnly }),
      source: 'local',
      note: 'Groq unavailable — switched seamlessly to local recommender.',
    }
  }
}
