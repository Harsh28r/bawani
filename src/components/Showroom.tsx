"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Fabric } from "@/components/Fabric";
import { mediaSlides, PhotoPeek, slideAt } from "@/components/PhotoPeek";
import { ago, can, coord, inr, isFieldRole, lineTotal, statusLabel } from "@/lib/format";
import { SURAT } from "@/lib/live";
import { useHouse } from "@/lib/store";
import { useLivePings } from "@/lib/use-live";
import type { Collection, Order } from "@/lib/types";
import { AUTO_CATALOGS, highlightOf, inCatalog, inCatalogList, PREMIUM_ID } from "@/lib/catalog-rules";

const AUTO: Collection[] = AUTO_CATALOGS.map((item) => ({
  id: item.id,
  name: item.id === PREMIUM_ID ? `★ ${item.name}` : item.name,
  kind: "saree",
  note: item.short,
  story: item.note,
  pattern: "zari",
  ground: item.ground,
  ink: "#f0c869",
  accent: "#f8edd4",
  by: "",
}));

export function Showroom() {
  const house = useHouse();
  const { pings } = useLivePings();
  const { session, collections, products, customers, people, tray, gps, gpsError } = house;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [shelf, setShelf] = useState<"library" | "folders">("library");
  const [writer, setWriter] = useState(false);
  const [bill, setBill] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trayNote, setTrayNote] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("new");
  const [shop, setShop] = useState("");
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [salesId, setSalesId] = useState(session && isFieldRole(session.role) ? session.id : "meera");
  const [place, setPlace] = useState("");
  const [note, setNote] = useState("");
  const [lat, setLat] = useState(SURAT.lat);
  const [lng, setLng] = useState(SURAT.lng);

  const visible = collections.filter((collection) => collection.kind === "saree");
  const stocked = visible.filter((collection) =>
    products.some((product) => product.collectionId === collection.id),
  );
  const rail = [...AUTO, ...stocked, ...visible.filter((collection) => !stocked.some((item) => item.id === collection.id))];
  const active =
    rail.find((collection) => collection.id === activeId) ?? stocked[0] ?? visible[0];
  const folderPieces = inCatalogList(products, active?.id);
  const pieces = shelf === "library" ? products.filter((product) => collections.some((collection) => collection.id === product.collectionId && collection.kind === "saree")) : folderPieces;
  const slides = mediaSlides(pieces, (product) => `${product.name} · ${inr(product.price)}`);
  const salesPeople = people.filter((person) => person.role === "sales");
  const counter = useMemo(
    () =>
      tray
        .map((line) => {
          const product = products.find((item) => item.id === line.productId);
          return product ? { product, qty: line.qty } : null;
        })
        .filter((line): line is { product: (typeof products)[number]; qty: number } => line !== null),
    [products, tray],
  );
  const total = counter.reduce((sum, line) => sum + line.product.price * line.qty, 0);

  function add(productId: string) {
    const message = house.addToTray(productId);
    setTrayNote(message);
  }

  function openWriter() {
    const writerSales = session && isFieldRole(session.role) ? session.id : salesId;
    const ping = pings.find((item) => item.salesId === writerSales);
    setPlace(ping && ping.place !== "Live location" && !ping.place.startsWith("Toward") ? ping.place : "");
    setLat(ping?.lat ?? SURAT.lat);
    setLng(ping?.lng ?? SURAT.lng);
    setError(null);
    setWriter(true);
  }

  function chooseCustomer(id: string) {
    setCustomerId(id);
    if (id === "new" || gps) return;
    const customer = customers.find((item) => item.id === id);
    if (!customer) return;
    setPlace((current) => current || customer.area);
    setLat(customer.lat);
    setLng(customer.lng);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = house.placeOrder({
      customerId: customerId === "new" ? null : customerId,
      draft:
        customerId === "new"
          ? { shop, name: buyer, phone, area: place }
          : null,
      salesId: session && isFieldRole(session.role) ? session.id : salesId,
      place,
      lat: gps?.lat ?? lat,
      lng: gps?.lng ?? lng,
      note,
    });
    if (result.error || !result.order) {
      setError(result.error ?? "The order was not written.");
      return;
    }
    setWriter(false);
    setBill(result.order);
    setShop("");
    setBuyer("");
    setPhone("");
    setNote("");
    setCustomerId("new");
  }

  if (bill) {
    const customer = customers.find((item) => item.id === bill.customerId);
    const sales = people.find((item) => item.id === bill.salesId);
    return (
      <div className="bill-wrap">
        <article className="bill">
          <p className="eyebrow">Bhavani · order slip</p>
          <h1>{bill.code}</h1>
          <p>
            Written by {sales?.name} for {customer?.shop}
            {customer ? ` · ${customer.name}` : ""}
          </p>
          <p>
            At {bill.place}
            <br />
            <small>{coord(bill.lat, bill.lng)}</small>
          </p>
          <ul>
            {bill.lines.map((line) => (
              <li key={line.productId}>
                <span>
                  {line.name} × {line.qty}
                </span>
                <strong>{inr(line.price * line.qty)}</strong>
              </li>
            ))}
          </ul>
          <p className="bill-total">
            <span>Total</span>
            <strong>{inr(lineTotal(bill.lines))}</strong>
          </p>
          {bill.note ? <p className="bill-note">{bill.note}</p> : null}
          <p className="stamp placed">{statusLabel(bill.status)}</p>
        </article>
        <div className="bill-actions">
          <button type="button" className="btn primary" onClick={() => setBill(null)}>
            Back to the showroom
          </button>
          <Link href="/orders" className="btn quiet">
            Open the order book
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="room">
      <header className="page-head">
        <p className="eyebrow">Showroom · {session?.name}</p>
        <h1>{active ? active.name : "The house"}</h1>
        <p className="lede">{active?.story ?? "Upload a collection from the desk and it will appear here."}</p>
        {session && isFieldRole(session.role) ? (
          <p className="live-line">
            {gps ? (
              <>
                <i className="pulse live" /> Sharing this device · {gps.place} · {coord(gps.lat, gps.lng)}
              </>
            ) : (
              gpsError || "Waiting for this device. The Surat route pin is still on the floor."
            )}
          </p>
        ) : (
          <p className="live-line">You are previewing the counter the sales team shows a customer.</p>
        )}
      </header>
      <div className="filters">
        <button type="button" className={shelf === "library" ? "chip on" : "chip"} onClick={() => setShelf("library")}>
          Library
        </button>
        <button type="button" className={shelf === "folders" ? "chip on" : "chip"} onClick={() => setShelf("folders")}>
          Folders
        </button>
      </div>
      {shelf === "folders" ? (
      <>
      <p className="rail-label">Pick the saree category</p>
      <div className="film">
        {rail.map((collection) => {
          const count = products.filter((product) => inCatalog(product, collection.id)).length;
          const cover = inCatalogList(products, collection.id).find((product) => product.photo)?.photo;
          const on = active?.id === collection.id;
          return (
            <div
              key={collection.id}
              className={`film-card${on ? " on" : ""}${count === 0 ? " empty-card" : ""}`}
            >
              {cover ? (
                <PhotoPeek src={cover} alt={collection.name} fill />
              ) : (
                <Fabric
                  pattern={collection.pattern}
                  ground={collection.ground}
                  ink={collection.ink}
                  accent={collection.accent}
                  className="film-swatch"
                />
              )}
              <button type="button" className="film-pick" onClick={() => setActiveId(collection.id)}>
                <span>{collection.name}</span>
                <small>{count === 0 ? "Empty" : `${count} ${count === 1 ? "saree" : "sarees"}`}</small>
              </button>
            </div>
          );
        })}
      </div>
      </>
      ) : null}
      <div className="room-body">
        <div className="piece-grid">
          {pieces.length === 0 ? (
            <p className="empty">
              {session && isFieldRole(session.role)
                ? "No saree in this category yet."
                : "No saree in this category yet. Open Collections to upload cloth."}
            </p>
          ) : null}
          {pieces.map((product) => {
            const onCounter = tray.find((line) => line.productId === product.id)?.qty ?? 0;
            const soldOut = product.stock <= 0;
            return (
              <article
                key={product.id}
                className="piece"
              >
                <div className="shot">
                  {product.photo ? (
                    <PhotoPeek src={product.photo} alt={product.name} fill slides={slides} index={slideAt(slides, product.id)} />
                  ) : (
                    <Fabric
                      pattern={product.pattern}
                      ground={product.ground}
                      ink={product.ink}
                      accent={product.accent}
                      className="shot-fill"
                    />
                  )}
                </div>
                <button
                  type="button"
                  className="piece-copy"
                  disabled={soldOut}
                  onClick={() => add(product.id)}
                >
                  {collections.find((entry) => entry.id === product.collectionId)?.kind === "saree" ? (
                    <p className="piece-brand">Bawani{highlightOf(product) ? <span className="piece-tag">{highlightOf(product)}</span> : null}</p>
                  ) : null}
                  <h2>{product.name}</h2>
                  <p>{product.fabric}</p>
                  <div className="price-row">
                    <strong>{inr(product.price)}</strong>
                    {product.mrp > product.price ? <s>{inr(product.mrp)}</s> : null}
                  </div>
                  <small>
                    {(product.photos?.length ?? 0) > 1 ? `${product.photos?.length} photos · ` : ""}
                    {product.videos?.length ? `${product.videos.length} video${product.videos.length > 1 ? "s" : ""} · ` : ""}
                    {soldOut ? "Out of the house" : `${product.stock} in the house`}
                  </small>
                  <span className={onCounter ? "piece-add on" : "piece-add"}>{soldOut ? "Out" : onCounter ? `${onCounter} added` : "Add"}</span>
                </button>
              </article>
            );
          })}
        </div>
        <aside className="tray">
          <div className="tray-head">
            <p className="eyebrow">On the counter</p>
            <strong>{counter.reduce((sum, line) => sum + line.qty, 0)}</strong>
          </div>
          {counter.length === 0 ? (
            <p className="empty">Nothing yet. Tap a saree to put it in front of the customer.</p>
          ) : (
            <ul>
              {counter.map((line) => (
                <li key={line.product.id}>
                  <span>
                    <strong>{line.product.name}</strong>
                    <small>{inr(line.product.price)}</small>
                  </span>
                  <span className="stepper">
                    <button type="button" onClick={() => house.setTrayQty(line.product.id, line.qty - 1)} aria-label="Remove one">
                      −
                    </button>
                    <em>{line.qty}</em>
                    <button type="button" onClick={() => add(line.product.id)} aria-label="Add one">
                      +
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="tray-total">
            <span>Wholesale</span>
            <strong>{inr(total)}</strong>
          </p>
          {trayNote ? <p className="notice">{trayNote}</p> : null}
          {can(session, "order") ? (
            <button type="button" className="btn primary" disabled={counter.length === 0} onClick={openWriter}>
              Write order for a customer
            </button>
          ) : null}
        </aside>
      </div>
      {writer ? (
        <div className="sheet-back" role="presentation" onClick={() => setWriter(false)}>
          <form
            className="sheet"
            onClick={(event) => event.stopPropagation()}
            onSubmit={submit}
          >
            <div className="sheet-head">
              <div>
                <p className="eyebrow">Place the order</p>
                <h2>Who is this for, and where are you standing?</h2>
              </div>
              <button type="button" className="text-btn" onClick={() => setWriter(false)}>
                Close
              </button>
            </div>
            <div className="sheet-grid">
              <div className="stack">
                {session && isFieldRole(session.role) ? (
                  <p className="locked">Written by {session.name}</p>
                ) : (
                  <label className="field">
                    <span>Written by</span>
                    <select value={salesId} onChange={(event) => setSalesId(event.target.value)}>
                      {salesPeople.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name} · {person.area}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="field">
                  <span>Customer</span>
                  <select value={customerId} onChange={(event) => chooseCustomer(event.target.value)}>
                    <option value="new">New customer</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.shop} · {customer.name}
                      </option>
                    ))}
                  </select>
                </label>
                {customerId === "new" ? (
                  <>
                    <label className="field">
                      <span>Shop</span>
                      <input value={shop} onChange={(event) => setShop(event.target.value)} placeholder="Lakshmi Silks" />
                    </label>
                    <label className="field">
                      <span>Person</span>
                      <input value={buyer} onChange={(event) => setBuyer(event.target.value)} placeholder="Komal Jain" />
                    </label>
                    <label className="field">
                      <span>Phone</span>
                      <input
                        value={phone}
                        inputMode="tel"
                        onChange={(event) => setPhone(event.target.value.replace(/[^\d\s+\-()]/g, ""))}
                        placeholder="98250 11021"
                      />
                    </label>
                  </>
                ) : null}
                <label className="field">
                  <span>Place this is being written</span>
                  <input
                    value={place}
                    onChange={(event) => setPlace(event.target.value)}
                    placeholder="Bombay Market, shop 12"
                  />
                </label>
                <p className="coord-line">
                  Pin {coord(gps?.lat ?? lat, gps?.lng ?? lng)}
                  {gps ? " · live from this device" : " · customer’s shop, until a phone shares location"}
                </p>
                <label className="field">
                  <span>Note for the house</span>
                  <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Blouse piece from the pallu." />
                </label>
                {error ? <p className="notice">{error}</p> : null}
                <button className="btn primary" type="submit">
                  Place this order · {inr(total)}
                </button>
              </div>
              <ul className="sheet-lines">
                {counter.map((line) => (
                  <li key={line.product.id}>
                    <span>
                      {line.product.name} × {line.qty}
                    </span>
                    <strong>{inr(line.product.price * line.qty)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
