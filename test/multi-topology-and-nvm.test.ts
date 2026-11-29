import {
  createExecutionContext,
  env,
  waitOnExecutionContext,
} from "cloudflare:test"
import { afterEach, expect, it } from "vitest"
import worker from "../src/index"
import { categoryRoutesForPart } from "../src/jlc/catalog"
import { normalizeProduct } from "../src/normalize"
import { saveParts } from "../src/parts-store"
import catalog from "./fixtures/catalog.json"

const contexts: ExecutionContext[] = []

afterEach(async () => {
  for (const ctx of contexts.splice(0)) {
    await waitOnExecutionContext(ctx)
  }
})

it("serves multi-valued TI boost and buck-boost converter topologies and parses Nonvolatile memory bytes", async () => {
  const boostSepicPart = normalizeProduct({
    store: {
      ...catalog.catalog[0],
      tiPartNumber: "TPS61170DRVR",
      genericPartNumber: "TPS61170",
    },
    information: { ProductFamilyDescription: "DC/DC converters" },
    parametrics: { Topology: { Value: "Boost, SEPIC" } },
  })
  expect(categoryRoutesForPart(boostSepicPart)).toContain(
    "/boost_converters/list",
  )

  const buckBoostPart = normalizeProduct({
    store: {
      ...catalog.catalog[0],
      tiPartNumber: "TPS63020DSJR",
      genericPartNumber: "TPS63020",
    },
    information: { ProductFamilyDescription: "DC/DC converters" },
    parametrics: { Topology: { Value: "Buck-Boost, Charge Pump" } },
  })
  expect(categoryRoutesForPart(buckBoostPart)).toContain(
    "/buck_boost_converters/list",
  )

  await saveParts(env, [boostSepicPart, buckBoostPart])

  const boostCtx = createExecutionContext()
  contexts.push(boostCtx)
  const boostResponse = await worker.fetch(
    new Request("https://test/boost_converters/list.json"),
    env,
    boostCtx,
  )
  const boostPayload: { boost_converters?: Array<{ mfr: string }> } =
    await boostResponse.json()
  expect(
    boostPayload.boost_converters?.some(
      (entry) => entry.mfr === "TPS61170DRVR",
    ),
  ).toBe(true)

  const buckBoostCtx = createExecutionContext()
  contexts.push(buckBoostCtx)
  const buckBoostResponse = await worker.fetch(
    new Request("https://test/buck_boost_converters/list.json"),
    env,
    buckBoostCtx,
  )
  const buckBoostPayload: { buck_boost_converters?: Array<{ mfr: string }> } =
    await buckBoostResponse.json()
  expect(
    buckBoostPayload.buck_boost_converters?.some(
      (entry) => entry.mfr === "TPS63020DSJR",
    ),
  ).toBe(true)

  const framMcu = normalizeProduct({
    store: {
      ...catalog.catalog[0],
      tiPartNumber: "MSP430FR2433IRGER",
      genericPartNumber: "MSP430FR2433",
    },
    information: { ProductFamilyDescription: "General-purpose MCUs" },
    parametrics: { "Nonvolatile memory": { Value: "15.5", Unit: "kByte" } },
  })
  expect(framMcu.flash_size_bytes).toBe(15872)
})
