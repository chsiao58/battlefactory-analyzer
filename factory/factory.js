/*
 * Gen 4 Battle Factory page.
 *
 * Everything here sits on top of the unmodified upstream scripts in src/js, which must be
 * loaded first. Keeping the changes in this folder is what keeps upstream pulls conflict free.
 *
 * The left side ("L", #p1) is the player and the right side ("R", #p2) the opponent.
 */

/* global calcHP, calcStats, getSelectOptions, FACTORY_ABILITIES */

// Only offer Pokemon and sets that can show up in the Battle Factory.
var getAllSetOptions = getSetOptions;
getSetOptions = function () { // eslint-disable-line no-global-assign
	var isListed = {};
	return getAllSetOptions(SETDEX_DPP).filter(function (option) {
		return option.set && option.set !== "Blank Set" && (!openSide || canUse(openSide, option));
	}).reduce(function (options, option) {
		// Every Pokemon is preceded by a heading
		if (!isListed[option.pokemon]) options.push({pokemon: option.pokemon, text: option.pokemon});
		isListed[option.pokemon] = true;
		return options.concat(option);
	}, []);
};

// The set lists ask for their options while they are open, without telling which one is asking.
var openSide = null;
$(".set-selector").bind("select2-opening", function () {
	openSide = getSide(this);
}).bind("select2-close", function () {
	if (openSide === getSide(this)) openSide = null;
});

function getSide(element) {
	return $(element).closest(".poke-info").prop("id") === "p1" ? "L" : "R";
}

function getSetSelector(side) {
	return $((side === "L" ? "#p1" : "#p2") + " input.set-selector");
}

/* Rounds: which sets they use, and their IVs */

var LEGENDARIES = [
	"Articuno", "Zapdos", "Moltres", "Raikou", "Entei", "Suicune", "Regirock", "Regice", "Registeel",
	"Latias", "Latios", "Heatran", "Regigigas", "Cresselia"
];
var ROUND_IVS = [0, 4, 8, 12, 16, 20, 24, 31]; // the last one stands for all later rounds too

function isSetInRound(option, round) {
	var setCount = Object.keys(SETDEX_DPP[option.pokemon]).length;
	var setNumber = +option.set.replace("Set", "");
	if ($("input[name='level']:checked").val() === "50") {
		if (round === 1) return setCount === 1;
		if (round <= 3) return setCount === 2 && setNumber === round - 1;
		round -= 3;
	}
	// From here on Level 50 is the same as Open Level, three rounds later
	if (setCount !== 4) return false;
	return round > 4 || (setNumber === round && LEGENDARIES.indexOf(option.pokemon) === -1);
}

function getRound() {
	return +$("input[name='round']:checked").val();
}

function getRoundIV(round) {
	return ROUND_IVS[Math.min(round, ROUND_IVS.length) - 1];
}

// The rounds the Pokemon of a side can come from, most likely first.
function getSourceRounds(side) {
	var round = getRound();
	if (side === "R" && $("#lastOpponent").prop("checked")) return [round + 1];
	if (round === 1) return [round];
	var rounds = [round, round - 1];
	// With enough trades, the player is also offered Pokemon from the next round
	return side === "L" && getTrades() >= NEXT_ROUND_TRADES ? rounds.concat(round + 1) : rounds;
}

// "Snorlax (Set1)" -> {pokemon: "Snorlax", set: "Set1"}
function parseSetId(id) {
	var split = id.lastIndexOf(" (");
	return {pokemon: id.slice(0, split), set: id.slice(split + 2, -1)};
}

function getItem(option) {
	return SETDEX_DPP[option.pokemon][option.set].item;
}

// The opponent never has a Pokemon or an item that is on the player's team.
function isTakenByTeam(option) {
	return team.some(function (member) {
		if (!member) return false;
		var other = parseSetId(member.id);
		return other.pokemon === option.pokemon || getItem(other) === getItem(option);
	});
}

function canUse(side, option) {
	if (side === "R" && isTakenByTeam(option)) return false;
	return getSourceRounds(side).some(function (round) {
		return isSetInRound(option, round);
	});
}

/* Trades made during the whole streak. Choosing the starting Pokemon counts as one too. */

var TRADES_KEY = "factoryTrades";
var NEXT_ROUND_TRADES = 7;

function getTrades() {
	return Math.max(0, ~~$("#trades").val());
}

// Leaves the selected Pokemon alone: the count only decides what the list offers next.
function setTrades(trades) {
	$("#trades").val(trades);
	try {
		localStorage.setItem(TRADES_KEY, trades);
	} catch (e) {
		// The count still works until the page is closed.
	}
}

$("#trades").change(function () {
	setTrades(getTrades());
});

$("#addTrade").click(function () {
	setTrades(getTrades() + 1);
});

try {
	$("#trades").val(Math.max(0, ~~localStorage.getItem(TRADES_KEY)));
} catch (e) {
	// Starts from 0.
}

/* Level and IVs */

function setFactoryLevel(pokeObjs) {
	pokeObjs.find(".level").val($("input[name='level']:checked").val());
	pokeObjs.each(function () {
		calcHP($(this));
		calcStats($(this));
	});
}

// The IVs of a side always go through its IV buttons, so that the two cannot disagree.
function setSideIV(side, iv) {
	$("#iv" + side + iv).prop("checked", true).change();
}

function getSideIV(side) {
	return +$("input[name='iv" + side + "']:checked").val();
}

function getSelectedOption(side) {
	var id = getSetSelector(side).val();
	return getSetOptions().filter(function (option) {
		return option.id === id;
	})[0];
}

// IVs of the round the selected set comes from. Some sets are used by several rounds.
function getDefaultIV(side) {
	var option = getSelectedOption(side);
	var rounds = getSourceRounds(side).filter(function (round) {
		return isSetInRound(option, round);
	});
	return getRoundIV(rounds.length ? rounds[0] : getRound());
}

// Moves on to another Pokemon where the selected one cannot show up anymore.
function updateSide(side) {
	if (canUse(side, getSelectedOption(side))) {
		setSideIV(side, getDefaultIV(side));
	} else {
		selectSet(getSetSelector(side), getSetOptions().filter(function (option) {
			return option.set && canUse(side, option);
		})[0].id);
	}
}

function updateSides() {
	updateSide("L");
	updateSide("R");
}

$("input[name='level']").change(function () {
	setFactoryLevel($(".poke-info"));
	updateSides();
});

$("input[name='ivL'], input[name='ivR']").change(function () {
	var pokeObj = $(this).closest(".poke-info");
	pokeObj.find(".ivs").val(this.value);
	calcHP(pokeObj);
	calcStats(pokeObj);
});

$("input[name='round']").change(function () {
	// A new round starts with its first opponent.
	$("#lastOpponent").prop("checked", false);
	updateSides();
});

$("#lastOpponent").change(function () {
	updateSide("R");
});

// Runs after the upstream handler, which resets the level and IVs to those of the set.
// Only touches its own side: the other Pokemon may well come from a different round.
$(".set-selector").change(function () {
	var side = getSide(this);
	setFactoryLevel($(this).closest(".poke-info"));
	setSideIV(side, getDefaultIV(side));
	showAbilities(side);
});

/* Abilities: a factory Pokemon randomly has one of those of its species */

// For abilities suppressed by Gastro Acid or replaced by Worry Seed. Must not be blank: the calc
// would use the default ability of the species instead.
var NO_ABILITY = "(none)";

function getAbilities(id) {
	return FACTORY_ABILITIES[parseSetId(id).pokemon] || [];
}

function setAbility(side, ability) {
	$("#ability" + side + "1").val(ability).change();
}

function showAbilities(side) {
	var abilities = getAbilities(getSetSelector(side).val());
	$("#ability" + side + "1").html(getSelectOptions(abilities.concat(NO_ABILITY)));
	setAbility(side, abilities[0]);
}

/* Current team: three slots of {id: "Snorlax (Set1)", iv: 12, ability: "Immunity"}, or null when empty */

var TEAM_KEY = "factoryTeam";
var TEAM_SIZE = 3;
var team = loadTeam();

function isValidMember(member) {
	return !!member && $("#ivL" + (~~member.iv)).length > 0 &&
		getAbilities("" + member.id).concat(NO_ABILITY).indexOf(member.ability) >= 0 && getSetOptions().some(function (option) {
		return option.id === member.id;
	});
}

function loadTeam() {
	var saved;
	try {
		saved = JSON.parse(localStorage.getItem(TEAM_KEY));
	} catch (e) {
		saved = null;
	}
	return Array.isArray(saved) ? saved : [];
}

function saveTeam() {
	try {
		localStorage.setItem(TEAM_KEY, JSON.stringify(team));
	} catch (e) {
		// The team still works until the page is closed.
	}
	showTeam();
	// Keeps the IVs of an opponent that can stay
	if (!canUse("R", getSelectedOption("R"))) updateSide("R");
}

function getCurrentMember() {
	return {id: $("#p1 input.set-selector").val(), iv: getSideIV("L"), ability: $("#abilityL1").val()};
}

function showTeam() {
	var current = getCurrentMember();
	$(".team-slot").each(function (i) {
		var member = team[i];
		var isCurrent = !!member && member.id === current.id && member.iv === current.iv &&
			member.ability === current.ability;
		var text = "Empty";
		if (member) {
			text = member.id + ", IV " + member.iv;
			if (member.ability === NO_ABILITY) {
				text += ", no ability";
			} else if (getAbilities(member.id).length > 1) {
				text += ", " + member.ability;
			}
		}
		$(this).find(".team-load")
			.text(text)
			.prop("disabled", !member)
			.toggleClass("team-current", isCurrent);
		$(this).find(".team-clear").prop("disabled", !member);
	});
}

// Same as picking the set from the list. A plain change event would make select2 show the first set.
function selectSet(selector, id) {
	selector.select2("data", {id: id, text: id});
	selector.data("select2-change-triggered", true);
	selector.change();
	selector.data("select2-change-triggered", false);
}

$(".team-load").click(function () {
	var member = team[$(this).closest(".team-slot").index(".team-slot")];
	selectSet($("#p1 input.set-selector"), member.id);
	setSideIV("L", member.iv);
	setAbility("L", member.ability);
});

$(".team-save").click(function () {
	team[$(this).closest(".team-slot").index(".team-slot")] = getCurrentMember();
	saveTeam();
});

$(".team-clear").click(function () {
	team[$(this).closest(".team-slot").index(".team-slot")] = null;
	saveTeam();
});

$("#p1 input.set-selector, input[name='ivL'], #abilityL1").change(showTeam);

// Selects the generation before the upstream ready handlers run: they would default to Gen 9.
$("#gen4").change();

// The sets are only known from here on.
for (var slot = 0; slot < TEAM_SIZE; slot++) {
	// Teams saved before abilities were stored
	if (team[slot] && !team[slot].ability) team[slot].ability = getAbilities("" + team[slot].id)[0];
	if (!isValidMember(team[slot])) team[slot] = null;
}
team.length = TEAM_SIZE;
showTeam();

// Runs last: the upstream ready handlers put the first set of the full list on both sides.
$(document).ready(updateSides);
