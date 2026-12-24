// @vitest-environment node
import { getInstance } from "d2/lib/d2";
import Dhis2 from "./Dhis2";

vi.mock("d2/lib/d2", () => ({ init: vi.fn(), getInstance: vi.fn(), getManifest: vi.fn() }));

// d2 sends the url as is: read it like the server does
const receivedParams = async (value) => {
  const post = vi.fn(async () => {});
  getInstance.mockResolvedValue({ Api: { getApi: () => ({ post }) } });

  await new Dhis2({ disableInitialize: true }).setDataValue({
    de: "de1",
    co: "coc1",
    ds: "ds1",
    ou: "ou1",
    pe: "2016Q1",
    value,
  });

  expect(post).toHaveBeenCalledTimes(1);
  return Object.fromEntries(new URL(post.mock.calls[0][0], "http://dhis2").searchParams);
};

describe("setDataValue", () => {
  it.each(["12", "-1.5", "", "un été"])("sends %j", async (value) => {
    expect(await receivedParams(value)).toEqual({ de: "de1", co: "coc1", ds: "ds1", ou: "ou1", pe: "2016Q1", value });
  });

  // known bug: the value isn't encoded, dhis2 receives it truncated or modified
  it.fails.each(["a & b", "1+1", "n#1", "100%25"])("sends %j", async (value) => {
    expect((await receivedParams(value)).value).toBe(value);
  });
});
