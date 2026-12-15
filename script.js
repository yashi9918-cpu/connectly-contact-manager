
const $ = id => document.getElementById(id);

let contacts = JSON.parse(localStorage.getItem("connectlyContacts") || "[]");

const modal = $("contactModal");
const form = $("contactForm");

function saveContacts() {
  localStorage.setItem("connectlyContacts",JSON.stringify(contacts));
}

function createId() {
  return crypto.randomUUID();
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0,2)
    .map(part => part[0].toUpperCase()).join("");
}

function updateStats() {
  $("totalCount").textContent = contacts.length;

  $("favoriteCount").textContent =
    contacts.filter(c => c.favorite).length;

  $("companyCount").textContent =
    new Set(contacts.map(c => c.company.trim().toLowerCase())
    .filter(Boolean)).size;
}

function renderContacts() {
  const query = $("searchInput").value.toLowerCase().trim();
  const filter = $("filterSelect").value;

  let filtered = contacts.filter(c =>
    [c.name,c.email,c.phone,c.company]
    .some(value => value.toLowerCase().includes(query))
  );

  if (filter === "favorites") {
    filtered = filtered.filter(c => c.favorite);
  }

  if (filter === "recent") {
    filtered = [...filtered].sort((a,b) => b.createdAt-a.createdAt);
    filtered = filtered.slice(0,5);
  }

  $("contactList").replaceChildren();
  $("emptyState").style.display = filtered.length ? "none" : "block";

  filtered.forEach(contact => {
    const row = document.createElement("tr");

    const cells = [
      "name","company","phone","email","type","actions"
    ];

    const nameCell = document.createElement("td");
    const nameWrap = document.createElement("div");
    nameWrap.className = "contact-name";

    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.textContent = initials(contact.name);

    const nameText = document.createElement("span");
    nameText.textContent = contact.name;

    nameWrap.append(avatar,nameText);
    nameCell.appendChild(nameWrap);
    row.appendChild(nameCell);

    ["company","phone","email"].forEach(key => {
      const cell = document.createElement("td");
      cell.textContent = contact[key] || "—";
      row.appendChild(cell);
    });

    const typeCell = document.createElement("td");
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = contact.type;
    typeCell.appendChild(tag);
    row.appendChild(typeCell);

    const actionCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "actions";

    const favoriteBtn = document.createElement("button");
    favoriteBtn.textContent = contact.favorite ? "★" : "☆";
    favoriteBtn.title = "Toggle favorite";
    favoriteBtn.onclick = () => toggleFavorite(contact.id);

    const editBtn = document.createElement("button");
    editBtn.textContent = "Edit";
    editBtn.onclick = () => editContact(contact.id);

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "delete";
    deleteBtn.onclick = () => deleteContact(contact.id);

    actions.append(favoriteBtn,editBtn,deleteBtn);
    actionCell.appendChild(actions);
    row.appendChild(actionCell);

    $("contactList").appendChild(row);
  });

  updateStats();
}

function openModal(contact = null) {
  form.reset();
  $("formError").textContent = "";

  if (contact) {
    $("modalTitle").textContent = "Edit Contact";
    $("contactId").value = contact.id;
    $("name").value = contact.name;
    $("email").value = contact.email;
    $("phone").value = contact.phone;
    $("company").value = contact.company;
    $("type").value = contact.type;
    $("notes").value = contact.notes;
    $("favorite").checked = contact.favorite;
  } else {
    $("modalTitle").textContent = "Add New Contact";
    $("contactId").value = "";
  }

  modal.classList.add("active");
  modal.setAttribute("aria-hidden","false");
}

function closeModal() {
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden","true");
}

$("addBtn").onclick = () => openModal();

$("closeModal").onclick = closeModal;

modal.addEventListener("click",e => {
  if (e.target === modal) closeModal();
});

function editContact(id) {
  const contact = contacts.find(c => c.id === id);
  if (contact) openModal(contact);
}

form.addEventListener("submit",e => {
  e.preventDefault();

  const id = $("contactId").value;

  const contact = {
    id: id || createId(),
    name: $("name").value.trim(),
    email: $("email").value.trim(),
    phone: $("phone").value.trim(),
    company: $("company").value.trim(),
    type: $("type").value,
    notes: $("notes").value.trim(),
    favorite: $("favorite").checked,
    createdAt: id
      ? contacts.find(c => c.id === id).createdAt
      : Date.now()
  };

  if (!contact.name || !contact.email) {
    $("formError").textContent = "Name and email are required.";
    return;
  }

  if (id) {
    contacts = contacts.map(c => c.id === id ? contact : c);
  } else {
    contacts.unshift(contact);
  }

  saveContacts();
  renderContacts();
  closeModal();
});

function deleteContact(id) {
  if (!confirm("Are you sure you want to delete this contact?")) return;

  contacts = contacts.filter(c => c.id !== id);
  saveContacts();
  renderContacts();
}

function toggleFavorite(id) {
  contacts = contacts.map(c =>
    c.id === id ? {...c,favorite:!c.favorite} : c
  );

  saveContacts();
  renderContacts();
}

$("searchInput").addEventListener("input",renderContacts);
$("filterSelect").addEventListener("change",renderContacts);

$("exportBtn").onclick = () => {
  const blob = new Blob(
    [JSON.stringify(contacts,null,2)],
    {type:"application/json"}
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "connectly-contacts.json";
  link.click();

  URL.revokeObjectURL(url);
};

$("importBtn").onclick = () => $("importFile").click();

$("importFile").addEventListener("change",async e => {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());

    if (!Array.isArray(imported)) {
      throw new Error("JSON must contain an array.");
    }

    const valid = imported.every(c =>
      c && typeof c.name === "string" &&
      typeof c.email === "string"
    );

    if (!valid) throw new Error("Invalid contact data.");

    const merged = new Map(contacts.map(c => [c.id,c]));

    imported.forEach(c => {
      const id = c.id || createId();
      merged.set(id,{
        id,
        name:c.name,
        email:c.email,
        phone:c.phone || "",
        company:c.company || "",
        type:c.type || "Other",
        notes:c.notes || "",
        favorite:Boolean(c.favorite),
        createdAt:c.createdAt || Date.now()
      });
    });

    contacts = [...merged.values()];
    saveContacts();
    renderContacts();
    alert("Contacts imported successfully!");

  } catch(error) {
    alert("Import failed: " + error.message);
  }

  e.target.value = "";
});

renderContacts();
