import { expect, test } from "@playwright/test";

test("student1 logs in, books a slot and sees it in the list", async ({ page }) => {
  // The dashboard is protected, so the middleware sends us to the login page first
  await page.goto("/dashboard?slot=slot-1");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Username").fill("student1");
  await page.getByLabel("Password").fill("pass1234");
  await page.getByRole("button", { name: "Log in" }).click();

  // Create the booking
  await expect(page.getByRole("heading", { name: "My appointments" })).toBeVisible();
  await expect(page.getByLabel("Clinic slot")).toHaveValue("slot-1");
  await page.getByLabel("Reason for visit").fill("E2E checkup");
  await page.getByRole("button", { name: "Book appointment" }).click();

  const bookings = page.getByRole("list", { name: "Booked appointments" }).getByRole("listitem");
  await expect(bookings.filter({ hasText: "E2E checkup" })).toBeVisible();

  // Still there after a reload, so it was saved by the API and not only shown optimistically
  await page.reload();
  await expect(bookings).toHaveCount(1);
  await expect(bookings).toContainText("Dr. Ayesha Khan");

  // Booking the same slot again: 409 message next to the form, and the list is rolled back
  await page.getByLabel("Reason for visit").fill("Second try");
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Slot already taken" })).toBeVisible();
  await expect(bookings).toHaveCount(1);
});
