
// Display current year
const yearElement = document.getElementById("year");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}

// Add click interaction to page cards
const pageCards = document.querySelectorAll(".page-card");

pageCards.forEach(card => {
    card.addEventListener("click", () => {
        console.log("Navigating to:", card.href);
    });
});
