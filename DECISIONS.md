# Rendering decisions

Variant 3: resource (A) = clinic slot, booking (B) = appointment.

| Page | Strategy | Reason |
| --- | --- | --- |
| `/` | SSG (`force-static`) | The text is the same for everyone and changes only when we deploy, so it is built once and served from the CDN. |
| `/resources` | SSR (`force-dynamic`, fetch with `no-store`) | The result depends on the search text and page number, and availability changes with every booking, so each request needs fresh data. |
| `/resources/[id]` | ISR (`revalidate = 60`) | Doctor, clinic and time rarely change, so a cached page is fast. It is refreshed at most every 60 seconds, and at once with `revalidatePath` when the slot is booked or its status changes. If a page is still old, the API answers 409, so a double booking is not possible. |
| `/dashboard` | Client Component (TanStack Query) in a static shell | The list is private and interactive: it needs loading and error states, an optimistic update and a rollback, which all happen in the browser. |
| `/staff` | SSR (`force-dynamic`) | Private data of all students. The role is checked again on the server before any data is loaded, and staff must see the newest bookings. |
| `/login` | SSG with a Client Component form | The page itself has no data. Only the form needs the browser. |
| `/forbidden`, 404 | SSG | Fixed text. |

The shared layout is a Server Component. Only the user menu reads the session, in the browser. If the layout read the session cookie on the server, every page would become dynamic and SSG and ISR would not work.
