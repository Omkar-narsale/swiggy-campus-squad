import localRestaurants from '../data/restaurants.json'

/**
 * Swiggy MCP Integration Adapter Layer
 *
 * Isolates frontend components from MCP transport/tool schema details.
 * - If VITE_SWIGGY_MCP_BRIDGE_URL is configured and reachable, queries the
 *   verified MCP bridge endpoints for restaurant discovery & menu retrieval.
 * - Otherwise, explicitly returns demo local catalog data with isLiveMcp = false
 *   so prototype vs live MCP capabilities are always honestly labeled.
 */

const MCP_BRIDGE_URL = import.meta.env.VITE_SWIGGY_MCP_BRIDGE_URL?.trim() || ''

export function getMcpIntegrationStatus() {
  if (MCP_BRIDGE_URL) {
    return {
      configured: true,
      mode: 'bridge-configured',
      bridgeUrl: MCP_BRIDGE_URL,
      capabilities: {
        restaurantDiscovery: 'MCP Bridge Configured',
        menuRetrieval: 'MCP Bridge Configured',
        restaurantInfo: 'MCP Bridge Configured',
        orderPlacement: 'Simulated Demo Checkout (Requires Verified Auth)',
      },
    }
  }

  return {
    configured: false,
    mode: 'demo-local',
    bridgeUrl: null,
    capabilities: {
      restaurantDiscovery: 'Local Demo Catalog (Swiggy MCP Not Connected)',
      menuRetrieval: 'Local Demo Catalog (Swiggy MCP Not Connected)',
      restaurantInfo: 'Local Demo Catalog (Swiggy MCP Not Connected)',
      orderPlacement: 'Simulated Demo Prototype Flow',
    },
  }
}

export async function discoverRestaurants({ campusName = '' } = {}) {
  if (MCP_BRIDGE_URL) {
    try {
      const res = await fetch(
        `${MCP_BRIDGE_URL.replace(/\/$/, '')}/restaurants?campus=${encodeURIComponent(campusName)}`
      )
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.restaurants) && json.restaurants.length > 0) {
          return {
            isLiveMcp: true,
            source: 'swiggy-mcp',
            label: 'Live Swiggy MCP Catalog',
            restaurants: json.restaurants,
          }
        }
      }
    } catch {
      // Fall through honestly to local demo catalog
    }
  }

  return {
    isLiveMcp: false,
    source: 'demo-local',
    label: 'Demo Restaurant Catalog (Local Fallback)',
    restaurants: localRestaurants,
  }
}

export async function getRestaurantMenu(restaurantId) {
  const localMatch =
    localRestaurants.find((r) => r.id === restaurantId) || localRestaurants[0]

  if (MCP_BRIDGE_URL && restaurantId) {
    try {
      const res = await fetch(
        `${MCP_BRIDGE_URL.replace(/\/$/, '')}/restaurants/${encodeURIComponent(restaurantId)}/menu`
      )
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.items) && json.items.length > 0) {
          return {
            isLiveMcp: true,
            source: 'swiggy-mcp',
            label: 'Live Swiggy MCP Menu',
            restaurant: json.restaurant || localMatch,
            items: json.items,
          }
        }
      }
    } catch {
      // Fall through honestly
    }
  }

  return {
    isLiveMcp: false,
    source: 'demo-local',
    label: 'Demo Menu Data (Illustrative Prices)',
    restaurant: localMatch,
    items: localMatch?.items || [],
  }
}

export function getLocalCatalogSnapshot() {
  return {
    isLiveMcp: false,
    source: 'demo-local',
    label: 'Demo Catalog (Illustrative Prices)',
    restaurants: localRestaurants,
  }
}
