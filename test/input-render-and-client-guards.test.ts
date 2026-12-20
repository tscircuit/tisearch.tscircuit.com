import { describe, expect, it } from "vitest"
import { getDisplayDriverMaxResolution } from "../src/jlc/display-driver-resolution"
import { renderErrorPage } from "../src/render"
import { createSearchRequest } from "../src/search-request"
import { TiClient } from "../src/ti-client"
import type { Env } from "../src/types"

describe("render, query, resolution, and TI client guards", () => {
  it("escapes breadcrumb href attributes in rendered HTML", () => {
    const html = renderErrorPage(
      '/components/" onclick="alert(1)',
      404,
      "Not found",
    )
    expect(html).not.toContain('" onclick="alert(1)"')
    expect(html).toContain("&quot;")
  })

  it("ignores zero-dimension bit resolutions and array attributes in getDisplayDriverMaxResolution", () => {
    expect(
      getDisplayDriverMaxResolution({
        mfr: "SSD1963QL9",
        description: "0x16 bit LCD display controller",
        extra: JSON.stringify({ attributes: ["640x480"] }),
      }),
    ).toBe("864x480")

    expect(
      getDisplayDriverMaxResolution({
        mfr: "UNKNOWN123",
        description: "0x0 bit interface",
      }),
    ).toBe("")
  })

  it("skips empty comma-only parametric filters and respects num_pins when pin_count is All", () => {
    const request = createSearchRequest(
      new URL(
        "https://tisearch.tscircuit.com/components/list?q=opamp&param_1_42=,%20,&pin_count=All&num_pins=8",
      ),
    )

    expect(request.parametricFilters).toEqual([])
    expect(request.postFilters.num_pins).toBe("8")
  })

  it("treats blank x-ratelimit-remaining headers as null instead of 0", async () => {
    const fetcher: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString()
      if (url.includes("/oauth/accesstoken")) {
        return new Response(
          JSON.stringify({ access_token: "tok", expires_in: 3600 }),
          { status: 200, headers: { "content-type": "application/json" } },
        )
      }
      if (url.includes("/parametrics")) {
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: {
            "content-type": "application/json",
            "x-ratelimit-remaining": "   ",
          },
        })
      }
      return new Response(
        JSON.stringify({
          tiPartNumber: "LM358DR",
          genericPartNumber: "LM358",
          quantity: 10,
          pricing: [],
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
            "x-ratelimit-remaining": "",
          },
        },
      )
    }

    const client = new TiClient(
      { TI_CLIENT_ID: "id", TI_CLIENT_SECRET: "secret" } as Env,
      fetcher,
    )
    const request = createSearchRequest(
      new URL("https://tisearch.tscircuit.com/components/list?q=LM358DR"),
    )
    const result = await client.search(request)
    expect(result.rateLimitRemaining).toBeNull()
  })
})
